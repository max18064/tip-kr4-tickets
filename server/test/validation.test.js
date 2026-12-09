import test from 'node:test';
import assert from 'node:assert/strict';
import { isTicketStatus, normalizeTicketTitle, positiveId, ticketFilters } from '../validation.js';

test('Название нормализуется, границы 3 и 100 допустимы', () => {
  assert.equal(normalizeTicketTitle('  Сеть  '), 'Сеть');
  assert.equal(normalizeTicketTitle('А'.repeat(3)), 'А'.repeat(3));
  assert.equal(normalizeTicketTitle('А'.repeat(100)), 'А'.repeat(100));
});

test('Пустое, короткое, слишком длинное и нестроковое название отклоняются', () => {
  for (const value of ['   ', 'АБ', 'А'.repeat(101), 123, null]) assert.equal(normalizeTicketTitle(value), null);
});

test('Допустимые статусы — open и closed', () => {
  for (const value of ['open', 'closed']) assert.equal(isTicketStatus(value), true);
  for (const value of ['pending', 'OPEN', true, null]) assert.equal(isTicketStatus(value), false);
});

test('ID — положительное целое, которое помещается в PostgreSQL integer', () => {
  assert.equal(positiveId('21'), 21);
  for (const value of [0, -1, 1.5, '1.0', '1e2', '2147483648', ['1']]) assert.equal(positiveId(value), null);
});

test('Поиск и фильтры проверяются вместе', () => {
  assert.deepEqual(ticketFilters({ q: ' СВЯЗЬ ', status: 'closed', categoryId: '3' }), { q: 'СВЯЗЬ', status: 'closed', categoryId: 3 });
  for (const invalid of [{ status: 'pending' }, { q: ['x', 'y'] }, { categoryId: '4' }, { q: 'А'.repeat(101) }]) {
    assert.equal(ticketFilters(invalid), null);
  }
});
