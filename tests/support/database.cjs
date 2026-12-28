const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const root = path.resolve(__dirname, '../../database');
const ids = new Set(['S01','S02','S03','S04','S05','S06']);

async function prepararBD(escenario) {
  if (!ids.has(escenario)) throw new Error('Escenario no reconocido.');
  if (process.env.TESIS_BD_DESECHABLE !== '1' || !process.env.TESIS_ADMIN_DATABASE_URL || !process.env.TESIS_DATABASE_URL) {
    throw new Error('Ejecutar únicamente en el entorno desechable de Compose.');
  }
  const admin = new Client({ connectionString: process.env.TESIS_ADMIN_DATABASE_URL, connectionTimeoutMillis: 5000 });
  await admin.connect();
  try {
    const { rows: [identidad] } = await admin.query('SELECT current_database() AS db, current_user AS usuario');
    if (identidad.db !== 'tesis_eval' || identidad.usuario !== 'tesis_admin') {
      throw new Error('Reinicio prohibido: identidad de base no experimental.');
    }
    await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=current_database() AND usename='tesis_app' AND pid<>pg_backend_pid()");
    await admin.query('BEGIN');
    try {
      await admin.query('DROP SCHEMA IF EXISTS public CASCADE');
      await admin.query('CREATE SCHEMA public');
      await admin.query('REVOKE ALL ON SCHEMA public FROM PUBLIC');
      await admin.query('GRANT USAGE ON SCHEMA public TO tesis_app');
      await admin.query(fs.readFileSync(path.join(root, escenario + '.sql'), 'utf8'));
      if (escenario === 'S05') {
        await admin.query(fs.readFileSync(path.join(root,'S05.seed.sql'), 'utf8'));
        await admin.query('GRANT SELECT ON ALL TABLES IN SCHEMA public TO tesis_app');
      } else {
        await admin.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO tesis_app');
        await admin.query('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO tesis_app');
      }
      await admin.query('COMMIT');
    } catch (e) {
      await admin.query('ROLLBACK');
      throw e;
    }
  } finally { await admin.end(); }
}

module.exports = { prepararBD };
