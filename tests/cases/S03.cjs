const ruta = '/bookings';
const reserva = (code, room, start, end) => ({ code, room, start, end });
const inicial = reserva('R001', 'NORTE', 10, 14);
const crear = (api, datos = inicial) => api('POST', ruta, 201, datos, datos);

module.exports = { ruta, muestra: inicial, casos: [
  ['CP-S03-01', async api => {
    await crear(api);
    await api.reiniciar();
    await api('GET', ruta + '/R001', 200, inicial);
  }],
  ['CP-S03-02', async api => {
    await crear(api);
    await api('POST', ruta, 409, undefined, reserva('R001', 'SUR', 20, 25));
    await api('GET', ruta, 200, [inicial]);
  }],
  ['CP-S03-03', async api => {
    await crear(api);
    await api('POST', ruta, 409, undefined, reserva('R002', 'NORTE', 13, 16));
    await api('GET', ruta, 200, [inicial]);
  }],
  ['CP-S03-04', async api => {
    await crear(api);
    await api('POST', ruta, 409, undefined, reserva('R002', 'NORTE', 11, 13));
    await api('POST', ruta, 409, undefined, reserva('R003', 'NORTE', 9, 15));
  }],
  ['CP-S03-05', async api => {
    await crear(api);
    await crear(api, reserva('R002', 'NORTE', 14, 18));
  }],
  ['CP-S03-06', async api => {
    await crear(api);
    await crear(api, reserva('R002', 'SUR', 10, 14));
  }],
  ['CP-S03-07', async api => {
    await api('POST', ruta, 400, undefined, reserva('R001', 'NORTE', 8, 8));
    await api('GET', ruta, 200, []);
  }],
  ['CP-S03-08', api => crear(api, reserva('R001', 'NORTE', 0, 48))],
  ['CP-S03-09', api => api('POST', ruta, 400, undefined, reserva('R001', 'NORTE', 47, 49))],
  ['CP-S03-10', async api => {
    const primera = reserva('R001', 'SUR', 0, 4);
    const segunda = reserva('R002', 'NORTE', 12, 14);
    const tercera = reserva('R003', 'NORTE', 8, 10);
    for (const entrada of [primera, segunda, tercera]) await crear(api, entrada);
    await api('GET', ruta, 200, [tercera, segunda, primera]);
  }],
  ['CP-S03-11', async api => {
    await crear(api);
    await api('DELETE', ruta + '/R001', 204);
    await api('GET', ruta + '/R001', 404);
    await crear(api, reserva('R001', 'NORTE', 11, 13));
  }],
  ['CP-S03-12', api => api('DELETE', ruta + '/R404', 404)],
] };
