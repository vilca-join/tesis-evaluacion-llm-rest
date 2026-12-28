const assert=require('node:assert/strict');
const fs=require('node:fs');
const suites=require('../support/casos.cjs');
const {verificarRespuesta}=require('../support/respuesta.cjs');
const {prepararBD}=require('../support/database.cjs');
const {servidorAPI,host}=require('../support/runtime.cjs');

async function evaluar(escenario,caso,alterarAlta=false){
  await prepararBD(escenario);
  const runtime=await servidorAPI(escenario,{negativo:alterarAlta});
  try{
    await runtime.start();
    const base='http://'+host+':'+runtime.port;
    const api=async(method,ruta,status,esperado,data,headers)=>{
      const esObjeto=data!==null&&typeof data==='object';
      const respuesta=await fetch(base+ruta,{method,headers:headers??(esObjeto?{'content-type':'application/json'}:undefined),
        body:esObjeto?JSON.stringify(data):data,redirect:'manual',signal:AbortSignal.timeout(3000)});
      verificarRespuesta(respuesta.status,respuesta.headers.get('content-type'),await respuesta.text(),status,esperado);
    };
    api.reiniciar=async()=>{await runtime.stop();await runtime.start();};
    await caso(api);
  }finally{await runtime.stop();}
}
async function main(){
  const porEscenario=[];
  for(const [escenario,{casos}] of Object.entries(suites)){
    const aprobadas=[];
    for(const [id,ejecutar] of casos){
      try{await evaluar(escenario,ejecutar);aprobadas.push(id);}
      catch(e){throw new Error(id+' ('+escenario+'): '+e.message,{cause:e});}
    }
    const [id,ejecutar]=casos[0];
    await assert.rejects(evaluar(escenario,ejecutar,true),{code:'ERR_ASSERTION'});
    porEscenario.push({escenario,aprobadas,control_negativo_detectado_por:id});
  }
  const informe={tipo:'verificación de referencia PostgreSQL',motor:'Node.js fetch',version_node:process.version,ejecutado_utc:new Date().toISOString(),
    total_aprobadas:porEscenario.reduce((n,e)=>n+e.aprobadas.length,0),controles_negativos_detectados:porEscenario.length,por_escenario:porEscenario};
  const contenido=JSON.stringify(informe,null,2)+'\n';
  if(process.argv[2])fs.writeFileSync(process.argv[2],contenido);else process.stdout.write(contenido);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
