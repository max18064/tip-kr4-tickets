const errors = {
  invalid_request: 'Проверьте название, категорию и статус обращения.',
  not_found: 'Обращение не найдено. Обновите список.',
  database_unavailable: 'База данных недоступна. Повторите попытку позже.',
};

async function request(path, options) {
  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Сервер недоступен. Проверьте подключение и повторите попытку.');
  }
  if (response.status === 204) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw new Error(errors[body?.error] ?? `Не удалось получить ответ от сервера (${response.status}).`);
  }
  return body;
}

function send(method, body) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

export const getCategories = signal => request('/categories', { signal });
export const getTickets = (filters, signal) => request(`/tickets?${new URLSearchParams(filters)}`, { signal });
export const createTicket = (title, categoryId) => request('/tickets', send('POST', { title, categoryId }));
export const changeStatus = (id, status) => request(`/tickets/${id}`, send('PATCH', { status }));
export const removeTicket = id => request(`/tickets/${id}`, { method: 'DELETE' });
