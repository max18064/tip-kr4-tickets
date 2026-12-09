import { useState } from 'react';

export default function TicketForm({ categories, busy, onCreate }) {
  const [title, setTitle] = useState('');
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const categoryId = selected || String(categories[0]?.id ?? '');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const trimmed = title.trim();
    if ([...trimmed].length < 3 || [...trimmed].length > 100) {
      setError('Введите название от 3 до 100 символов.');
      return;
    }
    if (!categoryId) return;
    setError('');
    if (await onCreate(trimmed, Number(categoryId))) setTitle('');
  }

  return (
    <form className="ticket-form" onSubmit={submit} noValidate>
      <label>
        Название обращения
        <input value={title} onChange={event => setTitle(event.target.value)} disabled={busy}
          placeholder="Например, не работает проектор" aria-describedby={error ? 'title-error' : undefined} />
      </label>
      <label>
        Категория
        <select value={categoryId} onChange={event => setSelected(event.target.value)} disabled={busy || !categories.length}>
          {categories.length ? categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>) : <option value="">Категории недоступны</option>}
        </select>
      </label>
      <button className="primary" disabled={busy || !categories.length}>Добавить обращение</button>
      {error && <p className="alert" id="title-error" role="alert">{error}</p>}
    </form>
  );
}
