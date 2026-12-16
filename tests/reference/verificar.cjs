const assert = require('node:assert/strict');
const fs = require('node:fs');
const { once } = require('node:events');
const suites = require('../support/casos.cjs');
const { verificarRespuesta } = require('../support/respuesta.cjs');
const { crearServidor } = require('./server.cjs');

async function evaluar(escenario, caso, alterarAlta = false) {
  const servidor = crearServidor(escenario, alterarAlta);
  try {
    servidor.listen(0, '127.0.0.1');
    await once(servidor, 'listening');
    const base = `http://127.0.0.1:${servidor.address().port}`;
    await caso(async (method, ruta, status, esperado, data, headers) => {
      const esObjeto = data !== null && typeof data === 'object';
      const respuesta = await fetch(base + ruta, {
        method,
        headers: headers ?? (esObjeto ? { 'content-type': 'application/json' } : undefined),
        body: esObjeto ? JSON.stringify(data) : data,
        redirect: 'manual',
        signal: AbortSignal.timeout(3000),
      });
      verificarRespuesta(respuesta.status, respuesta.headers.get('content-type'), await respuesta.text(), status, esperado);
    });
  } finally {
    const cierre = once(servidor, 'close');
    servidor.close();
    servidor.closeAllConnections();
    await cierre;
  }
}

async function main() {
  const porEscenario = [];
  for (const [escenario, { casos }] of Object.entries(suites)) {
    const aprobadas = [];
    for (const [id, ejecutar] of casos) {
      try {
        await evaluar(escenario, ejecutar);
        aprobadas.push(id);
      } catch (error) {
        throw new Error(`${id} (${escenario}): ${error.message}`, { cause: error });
      }
    }
    const [id, ejecutar] = casos[0];
    await assert.rejects(evaluar(escenario, ejecutar, true), { code: 'ERR_ASSERTION' });
    porEscenario.push({ escenario, aprobadas, control_negativo_detectado_por: id });
  }
  const informe = {
    tipo: 'verificación de referencia',
    motor: 'Node.js fetch',
    version_node: process.version,
    ejecutado_utc: new Date().toISOString(),
    total_aprobadas: porEscenario.reduce((total, escenario) => total + escenario.aprobadas.length, 0),
    controles_negativos_detectados: porEscenario.length,
    por_escenario: porEscenario,
  };
  const json = JSON.stringify(informe, null, 2) + '\n';
  const destino = process.argv[2];
  if (destino) fs.writeFileSync(destino, json);
  else process.stdout.write(json);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
