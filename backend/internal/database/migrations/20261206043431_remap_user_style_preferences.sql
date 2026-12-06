-- +goose Up
-- The style options now follow the hi-fi. chic_avant_garde keeps its name.
UPDATE users
SET style_preferences = jsonb_set(style_preferences, '{style}', (
    SELECT coalesce(jsonb_agg(
        CASE style
            WHEN 'colorful_eclectic' THEN 'colorful_electric'
            WHEN 'timeless_sophisticated' THEN 'professional'
            WHEN 'comfortable_relaxed' THEN 'casual'
            ELSE style
        END ORDER BY position
    ), '[]'::jsonb)
    FROM jsonb_array_elements_text(style_preferences -> 'style') WITH ORDINALITY AS picks (style, position)
))
WHERE style_preferences IS NOT NULL;

-- +goose Down
UPDATE users
SET style_preferences = jsonb_set(style_preferences, '{style}', (
    SELECT coalesce(jsonb_agg(
        CASE style
            WHEN 'colorful_electric' THEN 'colorful_eclectic'
            WHEN 'professional' THEN 'timeless_sophisticated'
            WHEN 'casual' THEN 'comfortable_relaxed'
            ELSE style
        END ORDER BY position
    ), '[]'::jsonb)
    FROM jsonb_array_elements_text(style_preferences -> 'style') WITH ORDINALITY AS picks (style, position)
))
WHERE style_preferences IS NOT NULL;
