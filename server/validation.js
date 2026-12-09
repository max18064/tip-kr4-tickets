export function normalizeTicketTitle(value) {
  if (typeof value !== 'string') return null;
  const title = value.trim();
  const length = [...title].length;
  return length >= 3 && length <= 100 && !title.includes('\0') ? title : null;
}

export function isTicketStatus(value) {
  return value === 'open' || value === 'closed';
}

export function positiveId(value) {
  if (typeof value === 'string' && /^[1-9][0-9]*$/.test(value)) value = Number(value);
  return Number.isInteger(value) && value > 0 && value <= 2147483647 ? value : null;
}

export function ticketFilters(query) {
  const { q = '', status = '', categoryId = '' } = query;
  if (typeof q !== 'string' || [...q.trim()].length > 100 || q.includes('\0')) return null;
  if (status !== '' && !isTicketStatus(status)) return null;
  const category = categoryId === '' ? null : positiveId(categoryId);
  if (categoryId !== '' && (category === null || category > 3)) return null;
  return { q: q.trim(), status: status || null, categoryId: category };
}
