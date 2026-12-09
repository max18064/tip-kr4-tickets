export default function TicketList({ items, busy, onToggle, onDelete }) {
  return (
    <ul className="tickets" aria-label="Список обращений">
      {items.map(ticket => (
        <li key={ticket.id}>
          <div className="ticket-name">
            <strong>{ticket.title}</strong>
            <span>№ {ticket.id} · {ticket.categoryName}</span>
          </div>
          <span className={`status ${ticket.status}`}>
            {ticket.status === 'open' ? 'Открыто' : 'Закрыто'}
          </span>
          <div className="row-actions">
            <button disabled={busy} onClick={() => onToggle(ticket)}>
              {ticket.status === 'open' ? 'Закрыть' : 'Открыть снова'}
            </button>
            <button className="danger" disabled={busy} onClick={() => onDelete(ticket)}>Удалить</button>
          </div>
        </li>
      ))}
    </ul>
  );
}
