-- +goose Up
ALTER TABLE users DROP COLUMN profile_picture_key;

-- +goose Down
ALTER TABLE users ADD COLUMN profile_picture_key TEXT;
