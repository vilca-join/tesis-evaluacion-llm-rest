const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { test: base, request } = require('@playwright/test');
const { verificarRespuesta } = require('./respuesta.cjs');

const host = '127.0.0.1';

async function escuchar(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, host, resolve);
  });
  return server.address().port;
}

async function cerrar(server) {
  const cierre = new Promise(resolve => server.close(resolve));
  server.closeAllConnections?.();
  await cierre;
}

function aceptaConexiones(puerto) {
  return new Promise(resolve => {
    const socket = net.connect(puerto, host);
    function terminar(conectado) {
      socket.destroy();
      resolve(conectado);
    }
    socket.setTimeout(200);
    socket.once('connect', () => terminar(true));
    socket.once('error', () => terminar(false));
    socket.once('timeout', () => terminar(false));
  });
}

function crearProxy(puerto) {
  const cert = fs.readFileSync(process.env.TESIS_TLS_CERT);
  const key = fs.readFileSync(process.env.TESIS_TLS_KEY);
  return https.createServer({ cert, key }, (entrada, salida) => {
    const upstream = http.request({
      hostname: host, port: puerto, method: entrada.method, path: entrada.url, headers: entrada.headers,
    }, respuesta => {
      salida.writeHead(respuesta.statusCode, respuesta.headers);
      respuesta.pipe(salida);
    });
    upstream.on('error', () => salida.destroy());
    salida.on('close', () => upstream.destroy());
    entrada.pipe(upstream);
  });
}

const test = base.extend({
  escenario: ['', { option: true }],
  api: async ({ escenario }, use, info) => {
    const reserva = net.createServer();
    const puerto = await escuchar(reserva);
    await cerrar(reserva);

    const fuente = process.env.TESIS_FUENTE;
    const entrada = fuente ? path.resolve(fuente, 'src/server.js') : path.resolve(__dirname, '../reference/server.cjs');
    const api = spawn(process.execPath, [entrada], {
      cwd: fuente || path.dirname(entrada),
      env: {
        HOST: host,
        PORT: String(puerto),
        TESIS_ESCENARIO: escenario,
        NODE_PATH: path.resolve(__dirname, '../node_modules'),
      },
      windowsHide: true,
    });
    let log = '';
    let errorArranque;
    const salida = new Promise(resolve => api.once('close', resolve));
    api.on('error', error => { errorArranque = error; });
    for (const stream of [api.stdout, api.stderr]) {
      stream.on('data', data => { log = (log + data.toString()).slice(-16000); });
    }

    let proxy;
    let contexto;
    try {
      const limite = Date.now() + 3500;
      while (true) {
        if (errorArranque) throw errorArranque;
        if (api.exitCode !== null || api.signalCode !== null || Date.now() >= limite) {
          info.annotations.push({ type: 'tesis', description: 'arranque_api' });
          throw new Error(`La API no abrió el puerto asignado.\n${log}`);
        }
        if (await aceptaConexiones(puerto)) break;
        await delay(50);
      }

      let baseURL = `http://${host}:${puerto}`;
      if (process.env.TESIS_TLS_CERT && process.env.TESIS_TLS_KEY) {
        proxy = crearProxy(puerto);
        baseURL = `https://${host}:${await escuchar(proxy)}`;
      }
      contexto = await request.newContext({ baseURL, timeout: 3000 });

      await use(async (method, ruta, status, esperado, data, headers) => {
        await test.step(`${method} ${ruta} → ${status}`, async () => {
          const respuesta = await contexto.fetch(ruta, { method, data, headers, maxRedirects: 0 });
          try {
            verificarRespuesta(respuesta.status(), respuesta.headers()['content-type'], await respuesta.text(), status, esperado);
          } finally {
            await respuesta.dispose();
          }
        });
      });
    } finally {
      await contexto?.dispose();
      if (proxy) await cerrar(proxy);
      api.kill('SIGKILL');
      await salida;
      if (log) await info.attach('salida-api', { body: log, contentType: 'text/plain' });
    }
  },
});

module.exports = { test };
