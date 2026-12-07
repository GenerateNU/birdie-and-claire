-- +goose Up
-- Existing names go whole into first_name; splitting on spaces would break multi-word first names.
ALTER TABLE users ADD COLUMN first_name TEXT;
ALTER TABLE users ADD COLUMN last_name TEXT NOT NULL DEFAULT '';
UPDATE users SET first_name = COALESCE(name, '');
ALTER TABLE users ALTER COLUMN first_name SET NOT NULL;
ALTER TABLE users DROP COLUMN name;

-- +goose Down
ALTER TABLE users ADD COLUMN name TEXT;
UPDATE users SET name = NULLIF(TRIM(first_name || ' ' || last_name), '');
ALTER TABLE users DROP COLUMN last_name;
ALTER TABLE users DROP COLUMN first_name;
