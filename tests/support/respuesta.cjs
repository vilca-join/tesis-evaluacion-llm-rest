const assert = require('node:assert/strict');

const errores = { 400: 'INVALID_INPUT', 404: 'NOT_FOUND', 409: 'CONFLICT', 415: 'UNSUPPORTED_MEDIA_TYPE' };

function verificarRespuesta(status, contenido, texto, esperado, cuerpo) {
  assert.equal(status, esperado, `Estado HTTP: se esperaba ${esperado} y se recibió ${status}`);
  if (esperado === 204) {
    assert.equal(texto, '');
    return;
  }
  assert.match(contenido ?? '', /^application\/json(?:\s*;|$)/i);
  assert.deepEqual(JSON.parse(texto), cuerpo ?? { error: errores[esperado] });
}

module.exports = { verificarRespuesta };
