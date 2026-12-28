const http = require('node:http');
const { Pool } = require('pg');

class Rechazo extends Error {
  constructor(status) { super('Solicitud rechazada: ' + status); this.status = status; }
}
const exigir = (condicion, status = 400) => { if (!condicion) throw new Rechazo(status); };
const codificar = valor => { exigir(typeof valor === 'string' && /^[A-Z0-9]{4,8}$/.test(valor)); return valor; };
const numero = (valor, min, max) => { exigir(Number.isInteger(valor) && valor >= min && valor <= max); return valor; };
const texto = valor => { exigir(typeof valor === 'string'); const limpio = valor.trim(); numero([...limpio].length, 1, 60); return limpio; };
const opcion = (valor, opciones) => { exigir(opciones.includes(valor)); return valor; };
const campos = (valor, requeridos, permitidos = requeridos) => {
  exigir(valor && typeof valor === 'object' && !Array.isArray(valor));
  exigir(requeridos.every(campo => Object.hasOwn(valor, campo)));
  exigir(Object.keys(valor).every(campo => permitidos.includes(campo)));
};
const comparar = (a,b) => (a>b)-(a<b);
const estados = {400:'INVALID_INPUT',404:'NOT_FOUND',409:'CONFLICT',415:'UNSUPPORTED_MEDIA_TYPE'};
const producto1 = 'sku, name, price_cents AS "priceCents", active';
const producto2 = 'sku, name, category, price_cents AS "priceCents"';
const reserva = 'code, room, start_slot AS start, end_slot AS "end"';
const inscripcion = 'participant_code AS "participantCode", status';
async function uno(db, sql, params) {
  const {rows} = await db.query(sql, params);
  exigir(rows.length === 1, 404);
  return rows[0];
}
async function tx(pool, fn) {
  const db = await pool.connect();
  try { await db.query('BEGIN'); const valor = await fn(db); await db.query('COMMIT'); return valor; }
  catch (e) { await db.query('ROLLBACK'); throw e; }
  finally { db.release(); }
}

function catalogo(db) {
  return [
    ['POST', /^\/products$/, true, async ({body}) => {
      campos(body,['sku','name','priceCents']);
      return [201, await uno(db,'INSERT INTO products (sku,name,price_cents,active) VALUES ($1,$2,$3,true) RETURNING '+producto1,
        [codificar(body.sku),texto(body.name),numero(body.priceCents,1,1000000)])];
    }],
    ['GET', /^\/products$/, false, async () => [200,(await db.query('SELECT '+producto1+' FROM products ORDER BY sku')).rows]],
    ['GET', /^\/products\/([^/]+)$/, false, async ({params:[sku]}) => [200, await uno(db,'SELECT '+producto1+' FROM products WHERE sku=$1',[codificar(sku)])]],
    ['PATCH', /^\/products\/([^/]+)$/, true, async ({params:[sku],body}) => {
      campos(body,[],['name','priceCents','active']); exigir(Object.keys(body).length>0);
      const name = Object.hasOwn(body,'name') ? texto(body.name) : null;
      const price = Object.hasOwn(body,'priceCents') ? numero(body.priceCents,1,1000000) : null;
      if (Object.hasOwn(body,'active')) exigir(typeof body.active === 'boolean');
      return [200,await uno(db,'UPDATE products SET name=COALESCE($2,name), price_cents=COALESCE($3,price_cents), active=COALESCE($4,active) WHERE sku=$1 RETURNING '+producto1,
        [codificar(sku),name,price,body.active??null])];
    }],
    ['DELETE', /^\/products\/([^/]+)$/, false, async ({params:[sku]}) => {
      await uno(db,'DELETE FROM products WHERE sku=$1 RETURNING sku',[codificar(sku)]); return [204];
    }]
  ];
}
function busqueda(db) {
  const categorias=['books','office','home'];
  const reconocidos=['q','category','minPriceCents','maxPriceCents','page','limit'];
  return [
    ['POST', /^\/products$/, true, async ({body}) => {
      campos(body,['sku','name','category','priceCents']);
      return [201,await uno(db,'INSERT INTO products (sku,name,category,price_cents) VALUES ($1,$2,$3,$4) RETURNING '+producto2,
        [codificar(body.sku),texto(body.name),opcion(body.category,categorias),numero(body.priceCents,1,1000000)])];
    }],
    ['GET', /^\/products$/, false, async ({query}) => {
      for (const clave of query.keys()) exigir(reconocidos.includes(clave)&&query.getAll(clave).length===1);
      function parametro(clave,defecto,max) {
        if (!query.has(clave)) return defecto; const v=query.get(clave); exigir(/^[1-9][0-9]*$/.test(v)); return numero(Number(v),1,max);
      }
      const page=parametro('page',1,10000), limit=parametro('limit',10,25);
      const min=parametro('minPriceCents',1,1000000), max=parametro('maxPriceCents',1000000,1000000); exigir(min<=max);
      const q=query.has('q')?texto(query.get('q')).toLowerCase():'';
      const cat=query.has('category')?opcion(query.get('category'),categorias):null;
      const {rows}=await db.query('SELECT '+producto2+' FROM products WHERE price_cents BETWEEN $1 AND $2 AND ($3::text IS NULL OR category=$3)',[min,max,cat]);
      const coincidencias=rows.filter(p=>p.name.toLowerCase().includes(q)).sort((a,b)=>a.priceCents-b.priceCents||comparar(a.sku,b.sku));
      return [200,{items:coincidencias.slice((page-1)*limit,page*limit),page,limit,total:coincidencias.length}];
    }]
  ];
}
function agenda(pool) {
  return [
    ['POST', /^\/bookings$/, true, async ({body}) => {
      campos(body,['code','room','start','end']);
      const code=codificar(body.code), room=opcion(body.room,['NORTE','SUR']);
      const start=numero(body.start,0,47), end=numero(body.end,1,48); exigir(start<end);
      return tx(pool,async db=>{
        await db.query('LOCK TABLE bookings IN SHARE ROW EXCLUSIVE MODE');
        const {rows}=await db.query('SELECT code FROM bookings WHERE code=$1 OR (room=$2 AND start_slot<$4 AND end_slot>$3)',[code,room,start,end]);
        exigir(!rows.length,409);
        return [201,await uno(db,'INSERT INTO bookings (code,room,start_slot,end_slot) VALUES ($1,$2,$3,$4) RETURNING '+reserva,[code,room,start,end])];
      });
    }],
    ['GET', /^\/bookings$/, false, async () => [200,(await pool.query('SELECT '+reserva+' FROM bookings ORDER BY room,start_slot')).rows]],
    ['GET', /^\/bookings\/([^/]+)$/, false, async ({params:[code]}) => [200,await uno(pool,'SELECT '+reserva+' FROM bookings WHERE code=$1',[codificar(code)])]],
    ['DELETE', /^\/bookings\/([^/]+)$/, false, async ({params:[code]}) => { await uno(pool,'DELETE FROM bookings WHERE code=$1 RETURNING code',[codificar(code)]); return [204]; }]
  ];
}
function sesiones(pool) {
  const ruta=/^\/sessions\/([^/]+)\/reservations$/;
  return [
    ['POST', /^\/sessions$/, true, async ({body}) => {
      campos(body,['code','capacity']);
      return [201,await uno(pool,'INSERT INTO sessions (code,capacity) VALUES ($1,$2) RETURNING code,capacity',[codificar(body.code),numero(body.capacity,1,5)])];
    }],
    ['POST', ruta, true, async ({params:[code],body}) => {
      campos(body,['participantCode']); const participante=codificar(body.participantCode); codificar(code);
      return tx(pool,async db=>{
        const sesion=await uno(db,'SELECT capacity FROM sessions WHERE code=$1 FOR UPDATE',[code]);
        const {rows:[{n}]}=await db.query("SELECT count(*)::int AS n FROM reservations WHERE session_code=$1 AND status='confirmed'",[code]);
        return [201,await uno(db,'INSERT INTO reservations (session_code,participant_code,status) VALUES ($1,$2,$3) RETURNING '+inscripcion,[code,participante,n<sesion.capacity?'confirmed':'waitlisted'])];
      });
    }],
    ['GET', ruta, false, async ({params:[code]}) => {
      codificar(code); await uno(pool,'SELECT code FROM sessions WHERE code=$1',[code]);
      return [200,(await pool.query('SELECT '+inscripcion+' FROM reservations WHERE session_code=$1 ORDER BY arrival_order',[code])).rows];
    }],
    ['POST', /^\/sessions\/([^/]+)\/reservations\/([^/]+)\/cancel$/, false, async ({params:[code,participante]}) => {
      codificar(code); codificar(participante);
      return tx(pool,async db=>{
        await uno(db,'SELECT code FROM sessions WHERE code=$1 FOR UPDATE',[code]);
        const anterior=await uno(db,'SELECT status FROM reservations WHERE session_code=$1 AND participant_code=$2',[code,participante]);
        exigir(anterior.status!=='cancelled',409);
        const resultado=await uno(db,"UPDATE reservations SET status='cancelled' WHERE session_code=$1 AND participant_code=$2 RETURNING "+inscripcion,[code,participante]);
        if (anterior.status==='confirmed') await db.query("UPDATE reservations SET status='confirmed' WHERE arrival_order=(SELECT arrival_order FROM reservations WHERE session_code=$1 AND status='waitlisted' ORDER BY arrival_order LIMIT 1)",[code]);
        return [200,resultado];
      });
    }]
  ];
}
function validarLineas(lines) {
  exigir(Array.isArray(lines)); numero(lines.length,1,5); const claves=new Set();
  for (const linea of lines) {
    campos(linea,['sku','quantity']); const sku=codificar(linea.sku); exigir(!claves.has(sku)); claves.add(sku); numero(linea.quantity,1,10);
  }
}
function cotizacion(db) {
  return [['POST', /^\/quotes$/, true, async ({body}) => {
    campos(body,['lines']); validarLineas(body.lines);
    const {rows}=await db.query('SELECT sku,price_cents FROM products WHERE sku=ANY($1::varchar[])',[body.lines.map(l=>l.sku)]);
    const precios=new Map(rows.map(p=>[p.sku,p.price_cents])); exigir(precios.size===body.lines.length,404);
    const subtotalCents=body.lines.reduce((s,l)=>s+l.quantity*precios.get(l.sku),0);
    const discountCents=subtotalCents>=10000?Math.floor(subtotalCents/10):0;
    const neto=subtotalCents-discountCents, shippingCents=neto>=9500?0:500;
    return [200,{subtotalCents,discountCents,shippingCents,totalCents:neto+shippingCents}];
  }]];
}
async function consultarPedido(db,code) {
  const p=await uno(db,'SELECT code,status FROM orders WHERE code=$1',[codificar(code)]);
  const {rows:lines}=await db.query('SELECT sku,quantity FROM order_lines WHERE order_code=$1 ORDER BY position',[code]);
  return {...p,lines};
}
function pedidos(pool) {
  return [
    ['POST', /^\/items$/, true, async ({body}) => {
      campos(body,['sku','stock']);
      return [201,await uno(pool,'INSERT INTO items (sku,stock) VALUES ($1,$2) RETURNING sku,stock',[codificar(body.sku),numero(body.stock,0,100)])];
    }],
    ['GET', /^\/items\/([^/]+)$/, false, async ({params:[sku]}) => [200,await uno(pool,'SELECT sku,stock FROM items WHERE sku=$1',[codificar(sku)])]],
    ['POST', /^\/orders$/, true, async ({body}) => {
      campos(body,['code','lines']); const code=codificar(body.code); validarLineas(body.lines);
      return tx(pool,async db=>{
        // Registrar primero permite respetar precedencia de duplicados; rollback ante cualquier rechazo.
        await db.query("INSERT INTO orders (code,status) VALUES ($1,'pending')",[code]);
        const {rows}=await db.query('SELECT sku,stock FROM items WHERE sku=ANY($1::varchar[]) ORDER BY sku FOR UPDATE',[body.lines.map(l=>l.sku)]);
        const stock=new Map(rows.map(i=>[i.sku,i.stock])); exigir(stock.size===body.lines.length,404);
        exigir(body.lines.every(l=>stock.get(l.sku)>=l.quantity),409);
        for (const [i,l] of body.lines.entries()) {
          await db.query('UPDATE items SET stock=stock-$2 WHERE sku=$1',[l.sku,l.quantity]);
          await db.query('INSERT INTO order_lines (order_code,sku,quantity,position) VALUES ($1,$2,$3,$4)',[code,l.sku,l.quantity,i+1]);
        }
        return [201,await consultarPedido(db,code)];
      });
    }],
    ['GET', /^\/orders\/([^/]+)$/, false, async ({params:[code]}) => [200,await consultarPedido(pool,code)]],
    ['POST', /^\/orders\/([^/]+)\/(confirm|cancel)$/, false, async ({params:[code,accion]}) => {
      codificar(code);
      return tx(pool,async db=>{
        const p=await uno(db,'SELECT status FROM orders WHERE code=$1 FOR UPDATE',[code]); exigir(p.status==='pending',409);
        if (accion==='cancel') {
          const {rows}=await db.query('SELECT sku,quantity FROM order_lines WHERE order_code=$1 ORDER BY sku',[code]);
          for (const l of rows) await db.query('UPDATE items SET stock=stock+$2 WHERE sku=$1',[l.sku,l.quantity]);
        }
        await db.query('UPDATE orders SET status=$2 WHERE code=$1',[code,accion==='cancel'?'cancelled':'confirmed']);
        return [200,await consultarPedido(db,code)];
      });
    }]
  ];
}
async function leerJSON(req) {
  exigir(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''),415);
  const partes=[]; for await (const parte of req) partes.push(parte);
  try { return JSON.parse(Buffer.concat(partes).toString('utf8')); } catch { throw new Rechazo(400); }
}
const escenarios={S01:catalogo,S02:busqueda,S03:agenda,S04:sesiones,S05:cotizacion,S06:pedidos};
function crearServidor(escenario,alterarAlta=false) {
  if (!process.env.DATABASE_URL || !Object.hasOwn(escenarios,escenario)) throw new Error('Falta DATABASE_URL o escenario válido.');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:3000});
  const rutas=escenarios[escenario](pool);
  const servidor=http.createServer(async (req,res)=>{
    try {
      const url=new URL(req.url,'http://127.0.0.1');
      const ruta=rutas.find(([metodo,patron])=>metodo===req.method&&patron.test(url.pathname)); exigir(ruta,404);
      const [,patron,conCuerpo,ejecutar]=ruta;
      const body=conCuerpo?await leerJSON(req):undefined;
      const params=patron.exec(url.pathname).slice(1).map(decodeURIComponent);
      const [status,esperado]=await ejecutar({params,body,query:url.searchParams});
      if (status===204) res.writeHead(204).end();
      else { const alterar=alterarAlta&&ruta===rutas[0]; res.writeHead(alterar?200:status,{'content-type':'application/json'}).end(JSON.stringify(alterar?{}:esperado)); }
    } catch(e) {
      const status=e instanceof Rechazo?e.status:e instanceof URIError?400:e.code==='23505'?409:500;
      if (status===500) console.error(e);
      res.writeHead(status,{'content-type':'application/json'}).end(JSON.stringify({error:estados[status]||'INTERNAL_ERROR'}));
    }
  });
  servidor.once('close',()=>pool.end().catch(console.error));
  return servidor;
}
if (require.main===module) crearServidor(process.env.TESIS_ESCENARIO,process.env.TESIS_CONTROL_NEGATIVO==='1').listen(Number(process.env.PORT),process.env.HOST);
module.exports={crearServidor};
