import { useEffect, useRef, useState } from 'react';
import { changeStatus, createTicket, getCategories, getTickets, removeTicket } from './api.js';
import TicketForm from './TicketForm.jsx';
import TicketList from './TicketList.jsx';

export default function App() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [reloadCategories, setReloadCategories] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [listError, setListError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [operationError, setOperationError] = useState('');
  const [message, setMessage] = useState('');
  const writeInProgress = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setCategoryError('');
    getCategories(controller.signal).then(result => {
      if (!controller.signal.aborted) setCategories(result);
    }).catch(error => {
      if (!controller.signal.aborted) setCategoryError(error.message);
    });
    return () => controller.abort();
  }, [reloadCategories]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setListError('');
    getTickets({ q: search.trim(), status, categoryId: category }, controller.signal).then(({ items }) => {
      if (!controller.signal.aborted) setItems(items);
    }).catch(error => {
      if (!controller.signal.aborted) setListError(error.message);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [search, status, category, refresh]);

  async function write(action, success) {
    if (writeInProgress.current) return false;
    writeInProgress.current = true;
    setBusy(true);
    setOperationError('');
    setMessage('');
    try {
      await action();
      setMessage(success);
      setRefresh(value => value + 1);
      return true;
    } catch (error) {
      setOperationError(error.message);
      return false;
    } finally {
      writeInProgress.current = false;
      setBusy(false);
    }
  }

  function toggle(ticket) {
    const nextStatus = ticket.status === 'open' ? 'closed' : 'open';
    return write(() => changeStatus(ticket.id, nextStatus), 'Статус обращения изменён.');
  }

  function deleteTicket(ticket) {
    if (window.confirm(`Удалить обращение «${ticket.title}»?`)) {
      return write(() => removeTicket(ticket.id), 'Обращение удалено.');
    }
  }

  const openCount = items.filter(ticket => ticket.status === 'open').length;

  return (
    <main>
      <h1>Система регистрации обращений</h1>
      <section className="panel" aria-labelledby="form-title">
        <h2 id="form-title">Новое обращение</h2>
        <TicketForm categories={categories} busy={busy}
          onCreate={(title, categoryId) => write(() => createTicket(title, categoryId), 'Обращение добавлено.')} />
        {categoryError && <p className="alert" role="alert">{categoryError} <button onClick={() => setReloadCategories(x => x + 1)}>Повторить загрузку категорий</button></p>}
        {operationError && <p className="alert" role="alert">{operationError}</p>}
        {message && <p className="success" role="status">{message}</p>}
      </section>

      <section className="panel" aria-labelledby="list-title" aria-busy={loading}>
        <div className="list-header">
          <h2 id="list-title">Обращения</h2>
          <button onClick={() => setRefresh(x => x + 1)}>Обновить</button>
        </div>
        <div className="filters">
          <label>Поиск по названию <input type="search" value={search} maxLength={100}
            placeholder="Введите часть названия" onChange={event => setSearch(event.target.value)} /></label>
          <label>Статус <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">Все</option><option value="open">Открытые</option><option value="closed">Закрытые</option>
          </select></label>
          <label>Фильтр по категории <select value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">Все категории</option>
            {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
        </div>
        <dl className="counts">
          <div><dt>Всего в выборке</dt><dd>{items.length}</dd></div>
          <div><dt>Открытых</dt><dd>{openCount}</dd></div>
        </dl>
        {loading && <p role="status">Загрузка обращений…</p>}
        {listError && <p className="alert" role="alert">{listError}</p>}
        {!loading && !listError && !items.length && <p className="empty">Обращения не найдены.</p>}
        {items.length > 0 && <TicketList items={items} busy={busy} onToggle={toggle} onDelete={deleteTicket} />}
      </section>
    </main>
  );
}
