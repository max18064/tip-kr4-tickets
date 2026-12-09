import { readFile } from 'node:fs/promises';
import { createPool } from './db.js';

if (!process.env.DATABASE_URL) throw new Error('Укажите DATABASE_URL в server/.env');

const pool = createPool(process.env.DATABASE_URL);
try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const file of ['001_schema.sql', '002_seed.sql']) {
      await client.query(await readFile(new URL(`./sql/${file}`, import.meta.url), 'utf8'));
    }
    await client.query('COMMIT');
    console.log('Схема и стартовые данные готовы.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
