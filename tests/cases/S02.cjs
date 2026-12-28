const ruta = '/products';
const p1 = { sku: 'P001', name: 'Cuaderno Rayado', category: 'office', priceCents: 1000 };
const p2 = { sku: 'P002', name: 'Cuaderno Liso', category: 'office', priceCents: 1000 };
const p3 = { sku: 'P003', name: 'Libro de Viajes', category: 'books', priceCents: 2000 };
const p4 = { sku: 'P004', name: 'Cuaderno Decorativo', category: 'home', priceCents: 600 };

async function cargar(api) {
  for (const registro of [p4, p2, p3, p1]) await api('POST', ruta, 201, registro, registro);
}

const listar = (api, query, items, total = items.length, page = 1, limit = 10) =>
  api('GET', ruta + query, 200, { items, page, limit, total });

module.exports = { ruta, muestra: { ...p1, name: 'Cuaderno', priceCents: 800 }, casos: [
  ['CP-S02-01', async api => {
    await api('POST', ruta, 201, p1, p1);
    await api('POST', ruta, 409, undefined, { ...p1, priceCents: 500 });
    await listar(api, '', [p1]);
  }],
  ['CP-S02-02', async api => {
    await api('POST', ruta, 400, undefined, { ...p1, category: 'toys' });
    await listar(api, '', []);
  }],
  ['CP-S02-03', async api => {
    await cargar(api);
    await api.reiniciar();
    await listar(api, '', [p4, p1, p2, p3]);
  }],
  ['CP-S02-04', async api => {
    await cargar(api);
    await listar(api, '?q=%20CUADERNO%20', [p4, p1, p2]);
  }],
  ['CP-S02-05', async api => {
    await cargar(api);
    await listar(api, '?q=cuaderno&category=office&minPriceCents=1000&maxPriceCents=1000', [p1, p2]);
  }],
  ['CP-S02-06', async api => {
    await cargar(api);
    await listar(api, '?category=books&q=cuaderno', []);
  }],
  ['CP-S02-07', async api => {
    await cargar(api);
    await listar(api, '?page=2&limit=2', [p2, p3], 4, 2, 2);
  }],
  ['CP-S02-08', async api => {
    await cargar(api);
    await listar(api, '?page=3&limit=2', [], 4, 3, 2);
  }],
  ['CP-S02-09', async api => { await api('GET', ruta + '?limit=26', 400); await api('GET', ruta + '?page=01', 400); await api('GET', ruta + '?limit=1.5', 400); }],
  ['CP-S02-10', api => api('GET', ruta + '?minPriceCents=1001&maxPriceCents=1000', 400)],
  ['CP-S02-11', api => api('GET', ruta + '?page=1&page=2', 400)],
  ['CP-S02-12', api => api('GET', ruta + '?orden=precio', 400)],
] };
