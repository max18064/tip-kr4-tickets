import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createPool } from './db.js';
import { ticketStore } from './store.js';
import { isTicketStatus, normalizeTicketTitle, positiveId, ticketFilters } from './validation.js';

const invalid = res => res.status(400).json({ error: 'invalid_request' });
const missing = res => res.status(404).json({ error: 'not_found' });

export function createApp(pool) {
  const app = express();
  const tickets = ticketStore(pool);
  const api = express.Router();
  app.disable('x-powered-by');
  api.use(express.json({ limit: '16kb' }));

  api.param('id', (req, res, next, value) => {
    req.ticketId = positiveId(value);
    if (req.ticketId === null) return invalid(res);
    next();
  });

  api.get('/health', (_req, res) => res.json({ status: 'ok' }));
  api.get('/categories', async (_req, res) => res.json(await tickets.categories()));
  api.get('/tickets', async (req, res) => {
    const filters = ticketFilters(req.query);
    if (!filters) return invalid(res);
    res.json({ items: await tickets.list(filters) });
  });
  api.get('/tickets/:id', async (req, res) => {
    const ticket = await tickets.find(req.ticketId);
    if (!ticket) return missing(res);
    res.json(ticket);
  });
  api.post('/tickets', async (req, res) => {
    const title = normalizeTicketTitle(req.body?.title);
    const categoryId = req.body?.categoryId;
    if (!title || typeof categoryId !== 'number' || positiveId(categoryId) === null) return invalid(res);
    try {
      res.status(201).json(await tickets.create(title, categoryId));
    } catch (error) {
      if (error.code === '23503') return invalid(res);
      throw error;
    }
  });
  api.patch('/tickets/:id', async (req, res) => {
    const status = req.body?.status;
    if (!isTicketStatus(status)) return invalid(res);
    const ticket = await tickets.updateStatus(req.ticketId, status);
    if (!ticket) return missing(res);
    res.json(ticket);
  });
  api.delete('/tickets/:id', async (req, res) => {
    if (!await tickets.remove(req.ticketId)) return missing(res);
    res.status(204).end();
  });
  api.use((_req, res) => missing(res));
  api.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') return invalid(res);
    console.error(`Ошибка API: ${error.code ?? error.message}`);
    res.status(503).json({ error: 'database_unavailable' });
  });
  app.use('/api', api);

  const client = fileURLToPath(new URL('../client/dist/', import.meta.url));
  if (existsSync(client)) app.use(express.static(client));
  return app;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (!process.env.DATABASE_URL) throw new Error('Укажите DATABASE_URL в server/.env');
  const pool = createPool(process.env.DATABASE_URL);
  const port = Number(process.env.PORT ?? 3000);
  const server = createApp(pool).listen(port, '127.0.0.1', () => {
    console.log(`Сервер запущен на http://127.0.0.1:${port}`);
  });
  process.once('SIGINT', () => server.close(() => pool.end()));
  process.once('SIGTERM', () => server.close(() => pool.end()));
}
