const columns = 't.id, t.title, t.status, c.id AS "categoryId", c.name AS "categoryName"';
const ticketSource = 'tickets t JOIN categories c ON c.id = t.category_id';

export function ticketStore(pool) {
  return {
    async categories() {
      const { rows } = await pool.query('SELECT id, name FROM categories ORDER BY id');
      return rows;
    },
    async list({ q, status, categoryId }) {
      const { rows } = await pool.query(
        `SELECT ${columns} FROM ${ticketSource}
         WHERE ($1::text = '' OR strpos(lower(t.title COLLATE "pg_c_utf8"), lower($1 COLLATE "pg_c_utf8")) > 0)
           AND ($2::text IS NULL OR t.status = $2)
           AND ($3::integer IS NULL OR t.category_id = $3)
         ORDER BY t.id`,
        [q, status, categoryId],
      );
      return rows;
    },
    async find(id) {
      const { rows } = await pool.query(`SELECT ${columns} FROM ${ticketSource} WHERE t.id = $1`, [id]);
      return rows[0];
    },
    async create(title, categoryId) {
      const { rows } = await pool.query(
        `WITH saved AS (
           INSERT INTO tickets (title, category_id) VALUES ($1, $2) RETURNING *
         )
         SELECT ${columns} FROM saved t JOIN categories c ON c.id = t.category_id`,
        [title, categoryId],
      );
      return rows[0];
    },
    async updateStatus(id, status) {
      const { rows } = await pool.query(
        `WITH saved AS (
           UPDATE tickets SET status = $2 WHERE id = $1 RETURNING *
         )
         SELECT ${columns} FROM saved t JOIN categories c ON c.id = t.category_id`,
        [id, status],
      );
      return rows[0];
    },
    async remove(id) {
      const { rowCount } = await pool.query('DELETE FROM tickets WHERE id = $1', [id]);
      return rowCount === 1;
    },
  };
}
