-- +goose Up
-- tank joined the top secondary types. The sync labels a product again only when its store data changes, so clearing
-- the label hash on store tops makes the next sync label them again.
UPDATE products SET attributes_hash = NULL WHERE slot = 'top' AND shopify_id IS NOT NULL;

-- Black Camisole, from backend/data/basics.json. The basics aren't labeled by the sync.
UPDATE products SET secondary_type = 'tank' WHERE id = 'e5023bef-c69b-4fc5-8bf3-5f1d18f603d3';

-- +goose Down
-- The cleared hashes need nothing back: the next sync labels those tops and stores a hash again.
UPDATE products SET secondary_type = '' WHERE id = 'e5023bef-c69b-4fc5-8bf3-5f1d18f603d3' AND secondary_type = 'tank';
