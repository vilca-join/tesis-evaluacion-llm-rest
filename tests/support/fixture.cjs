const fs=require('node:fs');
const http=require('node:http');
const https=require('node:https');
const {test:base,request}=require('@playwright/test');
const {verificarRespuesta}=require('./respuesta.cjs');
const {prepararBD}=require('./database.cjs');
const {host,escuchar,cerrar,servidorAPI}=require('./runtime.cjs');

function crearProxy(puerto){
  const cert=fs.readFileSync(process.env.TESIS_TLS_CERT);
  const key=fs.readFileSync(process.env.TESIS_TLS_KEY);
  return https.createServer({cert,key},(entrada,salida)=>{
    const upstream=http.request({hostname:host,port:puerto,method:entrada.method,path:entrada.url,headers:entrada.headers},respuesta=>{
      salida.writeHead(respuesta.statusCode,respuesta.headers);respuesta.pipe(salida);
    });
    upstream.on('error',()=>salida.destroy());
    salida.on('close',()=>upstream.destroy());
    entrada.pipe(upstream);
  });
}
const test=base.extend({
  escenario:['',{option:true}],
  api:async({escenario},use,info)=>{
    let runtime,proxy,contexto;
    try{
      try{await prepararBD(escenario);}
      catch(e){info.annotations.push({type:'tesis',description:'infraestructura'});throw e;}
      runtime=await servidorAPI(escenario,{fuente:process.env.TESIS_FUENTE});
      const iniciar=async()=>{
        try{await runtime.start();}
        catch(e){info.annotations.push({type:'tesis',description:e.tipo==='arranque_api'?'arranque_api':'infraestructura'});throw e;}
      };
      await iniciar();
      let baseURL='http://'+host+':'+runtime.port;
      if(process.env.TESIS_TLS_CERT&&process.env.TESIS_TLS_KEY){
        proxy=crearProxy(runtime.port);baseURL='https://'+host+':'+await escuchar(proxy);
      }
      contexto=await request.newContext({baseURL,timeout:3000});
      const api=async(method,ruta,status,esperado,data,headers)=>{
        await test.step(method+' '+ruta+' → '+status,async()=>{
          const respuesta=await contexto.fetch(ruta,{method,data,headers,maxRedirects:0});
          try{verificarRespuesta(respuesta.status(),respuesta.headers()['content-type'],await respuesta.text(),status,esperado);}
          finally{await respuesta.dispose();}
        });
      };
      api.reiniciar=async()=>test.step('Reiniciar proceso sin restablecer PostgreSQL',async()=>{await runtime.stop();await iniciar();});
      await use(api);
    }finally{
      try{await contexto?.dispose();if(proxy)await cerrar(proxy);}
      finally{await runtime?.stop();if(runtime?.log)await info.attach('salida-api',{body:runtime.log,contentType:'text/plain'});}
    }
  },
});
module.exports={test};
