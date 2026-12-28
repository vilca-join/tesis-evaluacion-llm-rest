const ruta = '/sessions';
const inscripciones = (code = 'T001') => `/sessions/${code}/reservations`;
const sesion = (api, capacity = 1, code = 'T001') => {
  const datos = { code, capacity };
  return api('POST', ruta, 201, datos, datos);
};
const registro = (participantCode, status = 'confirmed') => ({ participantCode, status });
const inscribir = (api, participantCode, status, code) =>
  api('POST', inscripciones(code), 201, registro(participantCode, status), { participantCode });
const cancelar = (api, participantCode, status = 200) =>
  api('POST', `${inscripciones()}/${participantCode}/cancel`, status,
    status === 200 ? registro(participantCode, 'cancelled') : undefined);

module.exports = { ruta, muestra: { code: 'T001', capacity: 2 }, casos: [
  ['CP-S04-01', async api => {
    await sesion(api);
    await api('GET', inscripciones(), 200, []);
  }],
  ['CP-S04-02', async api => {
    await sesion(api);
    await api('POST', ruta, 409, undefined, { code: 'T001', capacity: 2 });
    await inscribir(api, 'A001');
    await inscribir(api, 'A002', 'waitlisted');
  }],
  ['CP-S04-03', async api => {
    await api('POST', ruta, 400, undefined, { code: 'T001', capacity: 0 });
    await api('GET', inscripciones(), 404);
  }],
  ['CP-S04-04', async api => {
    await sesion(api);
    await inscribir(api, 'A001');
  }],
  ['CP-S04-05', async api => {
    await sesion(api);
    await inscribir(api, 'A001');
    await inscribir(api, 'A002', 'waitlisted');
    await api('GET', inscripciones(), 200, [registro('A001'), registro('A002', 'waitlisted')]);
  }],
  ['CP-S04-06', async api => {
    await sesion(api, 2);
    await inscribir(api, 'A001');
    await api('POST', inscripciones(), 409, undefined, { participantCode: 'A001' });
    await api('GET', inscripciones(), 200, [registro('A001')]);
  }],
  ['CP-S04-07', async api => {
    await sesion(api);
    await sesion(api, 1, 'T002');
    await inscribir(api, 'A001');
    await inscribir(api, 'A001', 'confirmed', 'T002');
    await inscribir(api, 'A002', 'waitlisted');
    await api('GET', inscripciones('T002'), 200, [registro('A001')]);
  }],
  ['CP-S04-08', async api => {
    await sesion(api);
    await inscribir(api, 'A001');
    await inscribir(api, 'A003', 'waitlisted');
    await inscribir(api, 'A002', 'waitlisted');
    await api.reiniciar();
    await cancelar(api, 'A001');
    await api('GET', inscripciones(), 200, [registro('A001', 'cancelled'), registro('A003'), registro('A002', 'waitlisted')]);
  }],
  ['CP-S04-09', async api => {
    await sesion(api);
    await inscribir(api, 'A001');
    await inscribir(api, 'A002', 'waitlisted');
    await inscribir(api, 'A003', 'waitlisted');
    await cancelar(api, 'A002');
    await api('GET', inscripciones(), 200, [registro('A001'), registro('A002', 'cancelled'), registro('A003', 'waitlisted')]);
    await cancelar(api, 'A001');
    await api('GET', inscripciones(), 200, [registro('A001', 'cancelled'), registro('A002', 'cancelled'), registro('A003')]);
  }],
  ['CP-S04-10', async api => {
    await sesion(api);
    await inscribir(api, 'A001');
    await cancelar(api, 'A001');
    await cancelar(api, 'A001', 409);
    await api('POST', inscripciones(), 409, undefined, { participantCode: 'A001' });
    await inscribir(api, 'A002');
  }],
  ['CP-S04-11', async api => { await api('POST', inscripciones('T404'), 404, undefined, { participantCode: 'A001' }); await api('GET', inscripciones('T404'), 404); await api('POST', inscripciones('T404')+'/A001/cancel', 404); }],
  ['CP-S04-12', async api => {
    await sesion(api);
    await cancelar(api, 'A999', 404);
    await api('GET', inscripciones(), 200, []);
  }],
] };
