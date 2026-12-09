CREATE TABLE IF NOT EXISTS categories (
    id integer PRIMARY KEY CHECK (id > 0),
    name varchar(40) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS tickets (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title varchar(100) NOT NULL,
    category_id integer NOT NULL REFERENCES categories(id),
    status varchar(10) NOT NULL DEFAULT 'open',
    CONSTRAINT ticket_title_length CHECK (char_length(btrim(title)) BETWEEN 3 AND 100),
    CONSTRAINT ticket_status CHECK (status IN ('open', 'closed'))
);
