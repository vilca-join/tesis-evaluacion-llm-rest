const ruta = '/quotes';
const linea = (sku, quantity, priceCents) => ({ sku, quantity, priceCents });
const totales = (subtotalCents, discountCents, shippingCents, totalCents) =>
  ({ subtotalCents, discountCents, shippingCents, totalCents });
const unaLinea = precio => linea('P001', 1, precio);
const cotizar = (api, lines, esperado) => api('POST', ruta, esperado ? 200 : 400, esperado, { lines });

module.exports = { ruta, muestra: { lines: [unaLinea(800)] }, casos: [
  ['CP-S05-01', api => cotizar(api, [linea('P001', 2, 1500), linea('P002', 3, 700)], totales(5100, 0, 500, 5600))],
  ['CP-S05-02', api => cotizar(api, [unaLinea(9499)], totales(9499, 0, 500, 9999))],
  ['CP-S05-03', api => cotizar(api, [unaLinea(9500)], totales(9500, 0, 0, 9500))],
  ['CP-S05-04', api => cotizar(api, [unaLinea(9999)], totales(9999, 0, 0, 9999))],
  ['CP-S05-05', api => cotizar(api, [unaLinea(10000)], totales(10000, 1000, 500, 9500))],
  ['CP-S05-06', api => cotizar(api, [unaLinea(10555)], totales(10555, 1055, 0, 9500))],
  ['CP-S05-07', api => cotizar(api, [])],
  ['CP-S05-08', api => cotizar(api, [unaLinea(300), linea('P001', 2, 400)])],
  ['CP-S05-09', api => cotizar(api, Array.from({ length: 6 }, (_, indice) => linea(`P00${indice + 1}`, 1, 100)))],
  ['CP-S05-10', api => cotizar(api, [linea('P001', 11, 1000)])],
  ['CP-S05-11', api => cotizar(api, [unaLinea(2.5)])],
  ['CP-S05-12', api => cotizar(api, [{ ...unaLinea(800), tax: 0 }])],
] };
