const ruta = '/items';
const ordenes = '/orders';
const orden = '/orders/O001';
const articulo = (sku, stock) => ({ sku, stock });
const linea = (sku, quantity) => ({ sku, quantity });
const crearArticulo = (api, sku, stock) => api('POST', ruta, 201, articulo(sku, stock), articulo(sku, stock));
const consultarStock = (api, sku, stock) => api('GET', `${ruta}/${sku}`, 200, articulo(sku, stock));
const pedir = (api, lines, status = 201) => {
  const pedido = { code: 'O001', lines };
  return api('POST', ordenes, status, status === 201 ? { ...pedido, status: 'pending' } : undefined, pedido);
};
const consultar = (api, lines, status = 'pending') => api('GET', orden, 200, { code: 'O001', lines, status });
const cambiar = (api, accion, lines, status) => api('POST', `${orden}/${accion}`, 200, { code: 'O001', lines, status });
const habituales = [linea('P001', 2)];

module.exports = { ruta, muestra: articulo('P001', 2), casos: [
  ['CP-S06-01', async api => {
    await crearArticulo(api, 'P001', 0);
    await consultarStock(api, 'P001', 0);
  }],
  ['CP-S06-02', async api => {
    await crearArticulo(api, 'P001', 3);
    await api('POST', ruta, 409, undefined, articulo('P001', 9));
    await consultarStock(api, 'P001', 3);
  }],
  ['CP-S06-03', async api => {
    await crearArticulo(api, 'P001', 2);
    await crearArticulo(api, 'P002', 3);
    const lines = [linea('P002', 1), linea('P001', 2)];
    await pedir(api, lines);
    await api.reiniciar();
    await consultar(api, lines);
    await consultarStock(api, 'P001', 0);
    await consultarStock(api, 'P002', 2);
  }],
  ['CP-S06-04', async api => {
    await crearArticulo(api, 'P001', 4);
    await crearArticulo(api, 'P002', 1);
    await pedir(api, [linea('P001', 2), linea('P002', 2)], 409);
    await consultarStock(api, 'P001', 4);
    await consultarStock(api, 'P002', 1);
    await api('GET', orden, 404);
  }],
  ['CP-S06-05', async api => {
    await crearArticulo(api, 'P001', 4);
    await pedir(api, [linea('P001', 2), linea('P999', 1)], 404);
    await consultarStock(api, 'P001', 4);
    await api('GET', orden, 404);
  }],
  ['CP-S06-06', async api => {
    await crearArticulo(api, 'P001', 4);
    await pedir(api, [linea('P001', 1), linea('P001', 2)], 400);
    await consultarStock(api, 'P001', 4);
    await api('GET', orden, 404);
  }],
  ['CP-S06-07', async api => {
    await crearArticulo(api, 'P001', 6);
    await pedir(api, habituales);
    await pedir(api, [linea('P001', 3)], 409);
    await consultarStock(api, 'P001', 4);
    await consultar(api, habituales);
  }],
  ['CP-S06-08', async api => {
    await crearArticulo(api, 'P001', 6);
    await pedir(api, habituales);
    await cambiar(api, 'confirm', habituales, 'confirmed');
    await consultar(api, habituales, 'confirmed');
    await consultarStock(api, 'P001', 4);
  }],
  ['CP-S06-09', async api => {
    await crearArticulo(api, 'P001', 4);
    await crearArticulo(api, 'P002', 3);
    const lines = [linea('P001', 2), linea('P002', 1)];
    await pedir(api, lines);
    await cambiar(api, 'cancel', lines, 'cancelled');
    await consultarStock(api, 'P001', 4);
    await consultarStock(api, 'P002', 3);
  }],
  ['CP-S06-10', async api => {
    await crearArticulo(api, 'P001', 4);
    await pedir(api, habituales);
    await cambiar(api, 'cancel', habituales, 'cancelled');
    await api('POST', orden + '/cancel', 409);
    await api('POST', orden + '/confirm', 409);
    await consultarStock(api, 'P001', 4);
    await consultar(api, habituales, 'cancelled');
  }],
  ['CP-S06-11', async api => {
    await crearArticulo(api, 'P001', 4);
    await pedir(api, habituales);
    await cambiar(api, 'confirm', habituales, 'confirmed');
    await api('POST', orden + '/cancel', 409);
    await api('POST', orden + '/confirm', 409);
    await consultarStock(api, 'P001', 2);
    await consultar(api, habituales, 'confirmed');
  }],
  ['CP-S06-12', api => api('POST', '/orders/O404/confirm', 404)],
] };
