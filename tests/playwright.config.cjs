const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  testMatch: '**/contratos.spec.cjs',
  workers: 1,
  retries: 0,
  timeout: 20000,
  outputDir: process.env.TESIS_OUTPUT_DIR || 'test-results',
  reporter: [['list'], ['json', { outputFile: process.env.TESIS_REPORTE || 'test-results/playwright.json' }]],
});
