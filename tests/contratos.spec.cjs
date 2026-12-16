const { test } = require('./support/fixture.cjs');

const suites = require('./support/casos.cjs');

const objetivo = process.env.TESIS_ESCENARIO;
if (objetivo && !Object.hasOwn(suites, objetivo)) {
  throw new Error(`Escenario desconocido: ${objetivo}`);
}
if (process.env.TESIS_FUENTE && !objetivo) {
  throw new Error('Definir TESIS_ESCENARIO para evaluar una fuente generada.');
}

for (const [escenario, { casos }] of Object.entries(suites)) {
  if (objetivo && objetivo !== escenario) continue;
  test.describe(escenario, () => {
    test.use({ escenario });
    for (const [id, ejecutar] of casos) {
      test(id, async ({ api }) => ejecutar(api));
    }
  });
}
