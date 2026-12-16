const http = require('node:http');

class Rechazo extends Error {
  constructor(status) {
    super(`Solicitud rechazada: ${status}`);
    this.status = status;
  }
}

const exigir = (condicion, status = 400) => {
  if (!condicion) throw new Rechazo(status);
};
const codificar = valor => {
  exigir(typeof valor === 'string' && /^[A-Z0-9]{4,8}$/.test(valor));
  return valor;
};
const numero = (valor, min, max) => {
  exigir(Number.isInteger(valor) && valor >= min && valor <= max);
  return valor;
};
const texto = valor => {
  exigir(typeof valor === 'string');
  const limpio = valor.trim();
  numero([...limpio].length, 1, 60);
  return limpio;
};
const opcion = (valor, opciones) => {
  exigir(opciones.includes(valor));
  return valor;
};
const campos = (valor, requeridos, permitidos = requeridos) => {
  exigir(valor && typeof valor === 'object' && !Array.isArray(valor));
  exigir(requeridos.every(campo => Object.hasOwn(valor, campo)));
  exigir(Object.keys(valor).every(campo => permitidos.includes(campo)));
};
const buscar = (registros, clave) => {
  const valor = registros.get(codificar(clave));
  exigir(valor, 404);
  return valor;
};
const registrar = (registros, clave, valor) => {
  exigir(!registros.has(clave), 409);
  registros.set(clave, valor);
  return [201, valor];
};
const comparar = (a, b) => (a > b) - (a < b);
const estados = { 400: 'INVALID_INPUT', 404: 'NOT_FOUND', 409: 'CONFLICT', 415: 'UNSUPPORTED_MEDIA_TYPE' };

function catalogo() {
  const productos = new Map();
  return [
    ['POST', /^\/products$/, true, ({ body }) => {
      campos(body, ['sku', 'name', 'priceCents']);
      const sku = codificar(body.sku);
      return registrar(productos, sku, { sku, name: texto(body.name), priceCents: numero(body.priceCents, 1, 1000000), active: true });
    }],
    ['GET', /^\/products$/, false, () => [200, [...productos.values()].sort((a, b) => comparar(a.sku, b.sku))]],
    ['GET', /^\/products\/([^/]+)$/, false, ({ params: [sku] }) => [200, buscar(productos, sku)]],
    ['PATCH', /^\/products\/([^/]+)$/, true, ({ params: [sku], body }) => {
      campos(body, [], ['name', 'priceCents', 'active']);
      exigir(Object.keys(body).length > 0);
      const cambios = { ...body };
      if (Object.hasOwn(body, 'name')) cambios.name = texto(body.name);
      if (Object.hasOwn(body, 'priceCents')) numero(body.priceCents, 1, 1000000);
      if (Object.hasOwn(body, 'active')) exigir(typeof body.active === 'boolean');
      const producto = buscar(productos, sku);
      Object.assign(producto, cambios);
      return [200, producto];
    }],
    ['DELETE', /^\/products\/([^/]+)$/, false, ({ params: [sku] }) => {
      buscar(productos, sku);
      productos.delete(sku);
      return [204];
    }],
  ];
}

function busqueda() {
  const productos = new Map();
  const categorias = ['books', 'office', 'home'];
  const reconocidos = ['q', 'category', 'minPriceCents', 'maxPriceCents', 'page', 'limit'];
  return [
    ['POST', /^\/products$/, true, ({ body }) => {
      campos(body, ['sku', 'name', 'category', 'priceCents']);
      const sku = codificar(body.sku);
      const valor = { sku, name: texto(body.name), category: opcion(body.category, categorias), priceCents: numero(body.priceCents, 1, 1000000) };
      return registrar(productos, sku, valor);
    }],
    ['GET', /^\/products$/, false, ({ query }) => {
      for (const clave of query.keys()) exigir(reconocidos.includes(clave) && query.getAll(clave).length === 1);
      function parametro(clave, defecto, max) {
        if (!query.has(clave)) return defecto;
        const valor = query.get(clave);
        exigir(/^[1-9][0-9]*$/.test(valor));
        return numero(Number(valor), 1, max);
      }
      const page = parametro('page', 1, 10000);
      const limit = parametro('limit', 10, 25);
      const minimo = parametro('minPriceCents', 1, 1000000);
      const maximo = parametro('maxPriceCents', 1000000, 1000000);
      exigir(minimo <= maximo);
      const q = query.has('q') ? texto(query.get('q')).toLowerCase() : '';
      const categoria = query.has('category') ? opcion(query.get('category'), categorias) : null;
      const coincidencias = [...productos.values()]
        .filter(p => p.name.toLowerCase().includes(q) && (!categoria || p.category === categoria)
          && p.priceCents >= minimo && p.priceCents <= maximo)
        .sort((a, b) => a.priceCents - b.priceCents || comparar(a.sku, b.sku));
      const inicio = (page - 1) * limit;
      return [200, { items: coincidencias.slice(inicio, inicio + limit), page, limit, total: coincidencias.length }];
    }],
  ];
}

function agenda() {
  const reservas = new Map();
  return [
    ['POST', /^\/bookings$/, true, ({ body }) => {
      campos(body, ['code', 'room', 'start', 'end']);
      const code = codificar(body.code);
      const room = opcion(body.room, ['NORTE', 'SUR']);
      const start = numero(body.start, 0, 47);
      const end = numero(body.end, 1, 48);
      exigir(start < end);
      const solapada = [...reservas.values()].some(r => r.room === room && r.start < end && start < r.end);
      exigir(!solapada, 409);
      return registrar(reservas, code, { code, room, start, end });
    }],
    ['GET', /^\/bookings$/, false, () => [200, [...reservas.values()].sort((a, b) => comparar(a.room, b.room) || a.start - b.start)]],
    ['GET', /^\/bookings\/([^/]+)$/, false, ({ params: [code] }) => [200, buscar(reservas, code)]],
    ['DELETE', /^\/bookings\/([^/]+)$/, false, ({ params: [code] }) => {
      buscar(reservas, code);
      reservas.delete(code);
      return [204];
    }],
  ];
}

function sesiones() {
  const datos = new Map();
  const reservas = /^\/sessions\/([^/]+)\/reservations$/;
  return [
    ['POST', /^\/sessions$/, true, ({ body }) => {
      campos(body, ['code', 'capacity']);
      const code = codificar(body.code);
      const capacity = numero(body.capacity, 1, 5);
      registrar(datos, code, { capacity, participantes: new Map() });
      return [201, { code, capacity }];
    }],
    ['POST', reservas, true, ({ params: [code], body }) => {
      campos(body, ['participantCode']);
      const participantCode = codificar(body.participantCode);
      const { capacity, participantes } = buscar(datos, code);
      const confirmados = [...participantes.values()].filter(r => r.status === 'confirmed').length;
      const status = confirmados < capacity ? 'confirmed' : 'waitlisted';
      return registrar(participantes, participantCode, { participantCode, status });
    }],
    ['GET', reservas, false, ({ params: [code] }) => [200, [...buscar(datos, code).participantes.values()]]],
    ['POST', /^\/sessions\/([^/]+)\/reservations\/([^/]+)\/cancel$/, false, ({ params: [code, participante] }) => {
      codificar(participante);
      const { participantes } = buscar(datos, code);
      const reserva = buscar(participantes, participante);
      exigir(reserva.status !== 'cancelled', 409);
      if (reserva.status === 'confirmed') {
        const siguiente = [...participantes.values()].find(r => r.status === 'waitlisted');
        if (siguiente) siguiente.status = 'confirmed';
      }
      reserva.status = 'cancelled';
      return [200, reserva];
    }],
  ];
}

function validarLineas(lines, conPrecio) {
  exigir(Array.isArray(lines));
  numero(lines.length, 1, 5);
  const claves = new Set();
  const esquema = conPrecio ? ['sku', 'quantity', 'priceCents'] : ['sku', 'quantity'];
  for (const linea of lines) {
    campos(linea, esquema);
    const sku = codificar(linea.sku);
    exigir(!claves.has(sku));
    claves.add(sku);
    numero(linea.quantity, 1, 10);
    if (conPrecio) numero(linea.priceCents, 1, 100000);
  }
}

function cotizacion() {
  return [['POST', /^\/quotes$/, true, ({ body }) => {
    campos(body, ['lines']);
    validarLineas(body.lines, true);
    const subtotalCents = body.lines.reduce((total, linea) => total + linea.quantity * linea.priceCents, 0);
    const discountCents = subtotalCents >= 10000 ? Math.floor(subtotalCents / 10) : 0;
    const neto = subtotalCents - discountCents;
    const shippingCents = neto >= 9500 ? 0 : 500;
    return [200, { subtotalCents, discountCents, shippingCents, totalCents: neto + shippingCents }];
  }]];
}

function pedidos() {
  const stock = new Map();
  const ordenes = new Map();
  return [
    ['POST', /^\/items$/, true, ({ body }) => {
      campos(body, ['sku', 'stock']);
      return registrar(stock, codificar(body.sku), { sku: body.sku, stock: numero(body.stock, 0, 100) });
    }],
    ['GET', /^\/items\/([^/]+)$/, false, ({ params: [sku] }) => [200, buscar(stock, sku)]],
    ['POST', /^\/orders$/, true, ({ body }) => {
      campos(body, ['code', 'lines']);
      const code = codificar(body.code);
      validarLineas(body.lines, false);
      exigir(!ordenes.has(code), 409);
      const existencias = body.lines.map(linea => buscar(stock, linea.sku));
      exigir(body.lines.every((linea, i) => existencias[i].stock >= linea.quantity), 409);
      body.lines.forEach((linea, i) => { existencias[i].stock -= linea.quantity; });
      return registrar(ordenes, code, { code, lines: body.lines, status: 'pending' });
    }],
    ['GET', /^\/orders\/([^/]+)$/, false, ({ params: [code] }) => [200, buscar(ordenes, code)]],
    ['POST', /^\/orders\/([^/]+)\/(confirm|cancel)$/, false, ({ params: [code, accion] }) => {
      const pedido = buscar(ordenes, code);
      exigir(pedido.status === 'pending', 409);
      if (accion === 'cancel') {
        for (const linea of pedido.lines) stock.get(linea.sku).stock += linea.quantity;
      }
      pedido.status = accion === 'cancel' ? 'cancelled' : 'confirmed';
      return [200, pedido];
    }],
  ];
}

async function leerJSON(req) {
  exigir(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''), 415);
  const partes = [];
  for await (const parte of req) partes.push(parte);
  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8'));
  } catch {
    throw new Rechazo(400);
  }
}

const escenarios = { S01: catalogo, S02: busqueda, S03: agenda, S04: sesiones, S05: cotizacion, S06: pedidos };

function crearServidor(escenario, alterarAlta = false) {
  const rutas = escenarios[escenario]();
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const ruta = rutas.find(([metodo, patron]) => metodo === req.method && patron.test(url.pathname));
      exigir(ruta, 404);
      const [, patron, conCuerpo, ejecutar] = ruta;
      const body = conCuerpo ? await leerJSON(req) : undefined;
      const params = patron.exec(url.pathname).slice(1).map(decodeURIComponent);
      const [status, esperado] = ejecutar({ params, body, query: url.searchParams });
      if (status === 204) {
        res.writeHead(204).end();
      } else {
        const alterar = alterarAlta && ruta === rutas[0];
        res.writeHead(alterar ? 200 : status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(alterar ? {} : esperado));
      }
    } catch (error) {
      const status = error instanceof Rechazo ? error.status : error instanceof URIError ? 400 : 500;
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: estados[status] || 'INTERNAL_ERROR' }));
    }
  });
}

if (require.main === module) {
  crearServidor(process.env.TESIS_ESCENARIO).listen(Number(process.env.PORT), process.env.HOST);
}
module.exports = { crearServidor };
