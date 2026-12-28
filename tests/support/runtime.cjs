const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

const host = '127.0.0.1';

async function escuchar(server) {
  await new Promise((resolve,reject)=>{ server.once('error',reject); server.listen(0,host,resolve); });
  return server.address().port;
}
async function cerrar(server) {
  const cierre=new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));
  server.closeAllConnections?.();
  await cierre;
}
function aceptaConexiones(port) {
  return new Promise(resolve=>{
    const socket=net.connect(port,host);
    function terminar(ok){socket.destroy();resolve(ok);}
    socket.setTimeout(200);
    socket.once('connect',()=>terminar(true));
    socket.once('error',()=>terminar(false));
    socket.once('timeout',()=>terminar(false));
  });
}
async function servidorAPI(escenario,{fuente,negativo=false}={}) {
  const reserva=net.createServer(), port=await escuchar(reserva);
  await cerrar(reserva);
  const entrada=fuente?path.resolve(fuente,'src/server.js'):path.resolve(__dirname,'../reference/server.cjs');
  let child, salida, errorArranque, log='';
  const stop=async()=>{
    if(!child) return;
    try {
      if (process.platform!=='win32' && child.pid) process.kill(-child.pid,'SIGKILL');
      else child.kill('SIGKILL');
    } catch(e){ if(e.code!=='ESRCH') throw e; }
    await salida;child=null;
  };
  const start=async()=>{
    errorArranque=null;
    child=spawn(process.execPath,[entrada],{
      cwd:fuente||path.dirname(entrada),
      env:{HOST:host,PORT:String(port),DATABASE_URL:process.env.TESIS_DATABASE_URL,
        TESIS_ESCENARIO:escenario,TESIS_CONTROL_NEGATIVO:negativo?'1':'0',
        NODE_PATH:path.resolve(__dirname,'../node_modules')},
      windowsHide:true,detached:process.platform!=='win32',
    });
    salida=new Promise(resolve=>child.once('close',resolve));
    child.on('error',e=>{errorArranque=e;});
    for(const stream of [child.stdout,child.stderr]) stream.on('data',data=>{log=(log+data.toString()).slice(-32000);});
    const limite=Date.now()+5000;
    while(true){
      if(errorArranque||child.exitCode!==null||child.signalCode!==null||Date.now()>=limite){
        const error=new Error('La API no abrió el puerto. '+(errorArranque?.message||'')+'\n'+log);
        error.tipo='arranque_api';await stop();throw error;
      }
      if(await aceptaConexiones(port)) break;
      await delay(50);
    }
  };
  const runtime={port,start,stop,get log(){return log}};
  return runtime;
}
module.exports={host,escuchar,cerrar,servidorAPI};
