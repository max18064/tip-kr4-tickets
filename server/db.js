import pg from 'pg';

export function createPool(connectionString, options = {}) {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 2500, ...options });
  pool.on('error', error => console.error(`Соединение с PostgreSQL: ${error.code ?? error.message}`));
  return pool;
}
