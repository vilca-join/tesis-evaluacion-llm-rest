const alta = { sku: 'P001', name: 'Cuaderno', priceCents: 800 };
const producto = { ...alta, active: true };
const ruta = '/products';
const detalle = '/products/P001';
const crear = (api, datos = alta) => api('POST', ruta, 201, { ...datos, name: datos.name.trim(), active: true }, datos);

module.exports = { ruta, muestra: alta, casos: [
  ['CP-S01-01', async api => {
    await crear(api, { ...alta, name: '  Cuaderno  ' });
    await api.reiniciar();
    await api('GET', detalle, 200, producto);
  }],
  ['CP-S01-02', async api => {
    await crear(api);
    await api('POST', ruta, 409, undefined, { ...alta, priceCents: 900 });
    await api('GET', detalle, 200, producto);
  }],
  ['CP-S01-03', async api => {
    await api('POST', ruta, 400, undefined, { ...alta, priceCents: 0 });
    await api('GET', ruta, 200, []);
  }],
  ['CP-S01-04', api => crear(api, { ...alta, priceCents: 1000000 })],
  ['CP-S01-05', api => api('GET', '/products/P404', 404)],
  ['CP-S01-06', api => api('GET', ruta, 200, [])],
  ['CP-S01-07', async api => {
    const lapiz = { sku: 'P002', name: 'Lápiz', priceCents: 200 };
    const inactivo = { ...lapiz, active: false };
    await crear(api, lapiz);
    await crear(api);
    await api('PATCH', '/products/P002', 200, inactivo, { active: false });
    await api('GET', ruta, 200, [producto, inactivo]);
  }],
  ['CP-S01-08', async api => {
    await crear(api);
    const nuevoPrecio = { priceCents: 1 };
    await api('PATCH', detalle, 200, { ...producto, ...nuevoPrecio }, nuevoPrecio);
    await api('GET', detalle, 200, { ...producto, ...nuevoPrecio });
  }],
  ['CP-S01-09', async api => {
    await crear(api);
    await api('PATCH', detalle, 400, undefined, { sku: 'P003', priceCents: 900 });
    await api('GET', detalle, 200, producto);
    await api('GET', '/products/P003', 404);
  }],
  ['CP-S01-10', async api => {
    await crear(api);
    await api('PATCH', detalle, 400, undefined, {});
    await api('PATCH', '/products/P404', 404, undefined, { name: 'Válido' });
    await api('GET', '/products/p001', 400);
    await api('GET', detalle, 200, producto);
  }],
  ['CP-S01-11', async api => {
    await crear(api);
    await api('DELETE', detalle, 204);
    await api('GET', detalle, 404);
    await crear(api, { ...alta, priceCents: 900 });
  }],
  ['CP-S01-12', api => api('DELETE', '/products/P404', 404)],
] };
