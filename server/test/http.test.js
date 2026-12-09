import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createApp } from '../server.js';
import { createPool } from '../db.js';

const database = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
if (!database) throw new Error('Укажите TEST_DATABASE_URL или DATABASE_URL');
const schema = `kr4_test_${randomBytes(8).toString('hex')}`;
const admin = createPool(database);
const pool = createPool(database, { options: `-c search_path=${schema}` });
let server;
let base;

async function listen(db) {
  const instance = createApp(db).listen(0, '127.0.0.1');
  await once(instance, 'listening');
  return instance;
}

async function request(path, method = 'GET', body) {
  const options = { method };
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${base}/api${path}`, options);
  const text = await response.text();
  return [response.status, text ? JSON.parse(text) : null];
}

before(async () => {
  await admin.query(`CREATE SCHEMA ${schema}`);
  for (const file of ['001_schema.sql', '002_seed.sql']) {
    await pool.query(await readFile(new URL(`../sql/${file}`, import.meta.url), 'utf8'));
  }
  server = await listen(pool);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  try {
    await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  } finally {
    await admin.end();
  }
});

test('Health, 3 категории, 5 стартовых обращений', async () => {
  assert.deepEqual(await request('/health'), [200, { status: 'ok' }]);
  const [status, categories] = await request('/categories');
  assert.equal(status, 200);
  assert.deepEqual(categories.map(x => x.id), [1, 2, 3]);
  const [listStatus, list] = await request('/tickets');
  assert.equal(listStatus, 200);
  assert.equal(list.items.length, 5);
});

test('Поиск, статус и категория совместимы, пустая выдача возвращается с 200', async () => {
  const [status, { items }] = await request(`/tickets?${new URLSearchParams({ q: 'СВЯЗЬ', status: 'closed', categoryId: '3' })}`);
  assert.equal(status, 200);
  assert.deepEqual(items.map(item => item.title), ['Пропадает связь по Wi-Fi']);
  assert.deepEqual(await request('/tickets?q=does-not-exist'), [200, { items: [] }]);
  assert.deepEqual(await request('/tickets?q=%25'), [200, { items: [] }]);
});

test('POST 201 и PATCH 200 сохраняют данные в PostgreSQL', async () => {
  const [status, created] = await request('/tickets', 'POST', { title: '  Проверка монитора  ', categoryId: 1 });
  assert.equal(status, 201);
  assert.deepEqual(created, { id: created.id, title: 'Проверка монитора', categoryId: 1, categoryName: 'Оборудование', status: 'open' });
  assert.deepEqual(await request(`/tickets/${created.id}`, 'PATCH', { status: 'closed' }), [200, { ...created, status: 'closed' }]);
  const { rows } = await pool.query('SELECT title, status FROM tickets WHERE id = $1', [created.id]);
  assert.deepEqual(rows[0], { title: 'Проверка монитора', status: 'closed' });
});

test('Неверные название, категория, ID, JSON и статус дают 400, данные не изменяются', async () => {
  const [, beforeList] = await request('/tickets');
  for (const input of [{ title: 'АБ', categoryId: 1 }, { title: 'Проверка', categoryId: 999 }]) {
    assert.deepEqual(await request('/tickets', 'POST', input), [400, { error: 'invalid_request' }]);
  }
  assert.deepEqual(await request('/tickets/1', 'PATCH', { status: 'pending' }), [400, { error: 'invalid_request' }]);
  assert.deepEqual(await request('/tickets/1.5'), [400, { error: 'invalid_request' }]);
  const response = await fetch(`${base}/api/tickets`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(response.status, 400);
  assert.deepEqual(await request('/tickets'), [200, beforeList]);
});

test('Несуществующий ID даёт 404, удаление даёт 204 с пустым телом', async () => {
  assert.equal((await request('/tickets/999999'))[0], 404);
  assert.equal((await request('/tickets/999999', 'PATCH', { status: 'closed' }))[0], 404);
  const [, ticket] = await request('/tickets', 'POST', { title: 'Удаляемое обращение', categoryId: 2 });
  assert.deepEqual(await request(`/tickets/${ticket.id}`, 'DELETE'), [204, null]);
  assert.deepEqual(await request(`/tickets/${ticket.id}`, 'DELETE'), [404, { error: 'not_found' }]);
  const { rows } = await pool.query('SELECT id FROM tickets WHERE id = $1', [ticket.id]);
  assert.deepEqual(rows, []);
});

test('После перезапуска HTTP-сервера данные сохранены', async () => {
  const [, ticket] = await request('/tickets', 'POST', { title: 'Проверка сохранения', categoryId: 3 });
  await new Promise(resolve => server.close(resolve));
  server = await listen(pool);
  base = `http://127.0.0.1:${server.address().port}`;
  assert.deepEqual(await request(`/tickets/${ticket.id}`), [200, ticket]);
});

test('При недоступном PostgreSQL перечисление возвращает 503', async () => {
  const unavailable = new URL(database);
  unavailable.hostname = '127.0.0.1';
  unavailable.port = '1';
  const disconnectedPool = createPool(unavailable.href);
  const disconnected = await listen(disconnectedPool);
  try {
    const response = await fetch(`http://127.0.0.1:${disconnected.address().port}/api/tickets`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'database_unavailable' });
  } finally {
    await new Promise(resolve => disconnected.close(resolve));
    await disconnectedPool.end();
  }
});
