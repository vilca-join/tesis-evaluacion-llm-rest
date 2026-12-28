const ruta = '/quotes';
const linea = (sku, quantity) => ({ sku, quantity });
const totales = (subtotalCents, discountCents, shippingCents, totalCents) =>
  ({ subtotalCents, discountCents, shippingCents, totalCents });
const cotizar = (api, lines, esperado, status=esperado?200:400) => api('POST', ruta, status, esperado, { lines });

module.exports = { ruta, muestra: { lines: [linea('P001',1)] }, casos: [
  ['CP-S05-01', api => cotizar(api,[linea('P001',2),linea('P002',3)],totales(5100,0,500,5600))],
  ['CP-S05-02', api => cotizar(api,[linea('P003',1)],totales(9499,0,500,9999))],
  ['CP-S05-03', api => cotizar(api,[linea('P004',1)],totales(9500,0,0,9500))],
  ['CP-S05-04', api => cotizar(api,[linea('P005',1)],totales(9999,0,0,9999))],
  ['CP-S05-05', api => cotizar(api,[linea('P006',1)],totales(10000,1000,500,9500))],
  ['CP-S05-06', api => cotizar(api,[linea('P007',1)],totales(10555,1055,0,9500))],
  ['CP-S05-07', async api => {await cotizar(api,[]);await cotizar(api,[linea('P001',1),linea('P999',1)],undefined,404);}],
  ['CP-S05-08', api => cotizar(api,[linea('P001',1),linea('P001',2)])],
  ['CP-S05-09', async api => {await cotizar(api,Array.from({length:6},(_,i)=>linea('P00'+(i+1),1)));await cotizar(api,[linea('P008',1)],totales(1,0,500,501));}],
  ['CP-S05-10', async api => {await cotizar(api,[linea('P001',11)]);await cotizar(api,[linea('P009',10)],totales(1000000,100000,0,900000));}],
  ['CP-S05-11', api => cotizar(api,[linea('P001',2.5)])],
  ['CP-S05-12', async api => {await cotizar(api,[{...linea('P001',1),priceCents:1}]);await cotizar(api,[{...linea('P001',1),tax:0}]);await cotizar(api,[linea('P001',1)],totales(1500,0,500,2000));}],
] };
