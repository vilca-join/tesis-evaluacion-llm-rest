const escenarios = {
  S01: require('../cases/S01.cjs'),
  S02: require('../cases/S02.cjs'),
  S03: require('../cases/S03.cjs'),
  S04: require('../cases/S04.cjs'),
  S05: require('../cases/S05.cjs'),
  S06: require('../cases/S06.cjs'),
};

for (const { ruta, muestra, casos } of Object.values(escenarios)) {
  casos.push(
    ['CP-COM-01', api => api('POST', ruta, 400, undefined, '{', { 'content-type': 'application/json' })],
    ['CP-COM-02', api => api('POST', ruta, 415, undefined, JSON.stringify(muestra), { 'content-type': 'text/plain' })],
    ['CP-COM-03', api => api('GET', '/ruta-inexistente', 404)],
  );
}

module.exports = escenarios;
