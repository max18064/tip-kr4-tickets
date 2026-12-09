INSERT INTO categories (id, name) VALUES
    (1, 'Оборудование'), (2, 'Программное обеспечение'), (3, 'Сеть')
ON CONFLICT (id) DO NOTHING;

INSERT INTO tickets (title, category_id, status)
SELECT sample.title, sample.category_id, sample.status
FROM (VALUES
    ('Принтер оставляет полосы', 1, 'open'),
    ('Не запускается редактор', 2, 'open'),
    ('Пропадает связь по Wi-Fi', 3, 'closed'),
    ('Не работает проектор', 1, 'closed'),
    ('Нужен доступ к учебной сети', 3, 'open')
) AS sample(title, category_id, status)
WHERE NOT EXISTS (SELECT 1 FROM tickets);
