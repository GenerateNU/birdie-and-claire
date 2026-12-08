package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/shopify"
	"birdie-and-claire/internal/utils/pagination"

	"github.com/google/uuid"
	"github.com/pgvector/pgvector-go"
)

type ProductRepository interface {
	Exists(ctx context.Context, productID uuid.UUID) (bool, error)
	// FindSimilar ranks a slot's products by distance to the embedding, less a bonus per matching nice tag and a bonus
	// when the product's labeled type is one of the type picks.
	FindSimilar(ctx context.Context, params FindSimilarParams) ([]ScoredProduct, error)
	// GetEmbedding returns a nil embedding for a product that has none yet, and ErrNotFound for a missing product.
	GetEmbedding(ctx context.Context, productID uuid.UUID) ([]float32, models.ProductSlot, error)
	// GetAverageEmbedding averages the embeddings of the products that have one, and returns nil when none do.
	GetAverageEmbedding(ctx context.Context, productIDs []uuid.UUID) ([]float32, error)
	// UpsertShopifyProduct inserts or updates the product as a Birdie & Claire product and marks it active.
	UpsertShopifyProduct(ctx context.Context, product shopify.ShopifyProduct, slot models.ProductSlot) (SyncedProduct, error)
	// UpsertBasic inserts or updates the basic on its fixed ID and marks it active. The embedding hash it returns is nil
	// until SaveEmbedding has stored a vector for the basic.
	UpsertBasic(ctx context.Context, basic models.Basic) (SyncedProduct, error)
	// SaveLabels stores what the catalog sync's LLM labeled the product with, and the hash of what it labeled from.
	SaveLabels(ctx context.Context, productID uuid.UUID, attributes models.ProductAttributes, secondaryType *string, attributesHash string) error
	SaveEmbedding(ctx context.Context, productID uuid.UUID, embedding []float32, embeddingHash string) error
	ClearEmbedding(ctx context.Context, productID uuid.UUID) error
	// DeactivateShopifyProductsExcept marks inactive every active Birdie & Claire product whose shopify_id is not in
	// keepShopifyIDs, and returns how many it marked. Demo products are left alone.
	DeactivateShopifyProductsExcept(ctx context.Context, keepShopifyIDs []int64) (int64, error)
	ListUnownedProducts(ctx context.Context, userID uuid.UUID, params pagination.CursorParams) (pagination.Page[models.ProductResponse], error)
	// ListBirdieAndClaireProducts lists the active store products that match filter, marking the ones userID owns.
	ListBirdieAndClaireProducts(ctx context.Context, userID uuid.UUID, filter models.BirdieAndClaireProductFilter, params pagination.CursorParams) (models.BirdieAndClaireProductPage, error)
	HasBirdieAndClaireProducts(ctx context.Context, userID uuid.UUID, filter models.BirdieAndClaireProductFilter) (bool, error)
	// FindSimilarBirdieAndClaireProducts returns up to limit of the products that match filter, closest to embedding
	// first, marking the ones userID owns. Products without an embedding, and excludeIDs, are left out.
	FindSimilarBirdieAndClaireProducts(ctx context.Context, userID uuid.UUID, filter models.BirdieAndClaireProductFilter, embedding []float32, excludeIDs []uuid.UUID, limit int) ([]models.BirdieAndClaireProductResponse, error)
	// FindPurchaseInfo maps each of productIDs that exists to what decides whether userID can buy it.
	FindPurchaseInfo(ctx context.Context, userID uuid.UUID, productIDs []uuid.UUID) (map[uuid.UUID]models.ProductPurchaseInfo, error)
	// FindActiveBirdieAndClaireProducts returns the products among productIDs that are active store products, in
	// productIDs' order. A missing, inactive, basic or demo product is left out.
	FindActiveBirdieAndClaireProducts(ctx context.Context, productIDs []uuid.UUID) ([]models.ProductResponse, error)
}

const (
	// measured on the style preferences eval pairs against the Birdie & Claire catalog; see
	// docs/Style_Preferences_Design.md
	bonusPerTag = 0.05
	// no positive weight passed the occasion-fit rule on the eval pairs' shoes and bottoms; see docs/Style_Preferences_Design.md
	typePickBonus = 0
	// untuned: never swept on the Birdie & Claire catalog; see docs/Style_Preferences_Design.md
	necklinePickBonus = 0.05
	// untuned: docs/Basics_Research.md's small penalty, so a basic only wins a slot when it is a clearly better match
	basicPenalty = 0.05
)

// FindSimilarParams says which products FindSimilar ranks and how. Tags match both the store's tags and the labeled
// tag lists, except that a labeled color never excludes; pass them lowercase. Every list may be nil.
type FindSimilarParams struct {
	Embedding         []float32
	Slot              models.ProductSlot
	ExcludeTags       []string
	NiceTags          []string
	TypePicks         []string
	ExcludeProductIDs []uuid.UUID
	// SameSecondaryTypeAs keeps only the products with this product's secondary type, when it has been labeled. Nil
	// keeps every secondary type.
	SameSecondaryTypeAs *uuid.UUID
	models.SecondaryTypeFilter
	// Source keeps only the products from this source. Nil keeps every source.
	Source *models.ProductSource
	Limit  int
}

// ScoredProduct is a FindSimilar result. A lower score is a better match.
type ScoredProduct struct {
	Product models.ProductResponse
	Score   float64
}

// SyncedProduct is what the catalog sync needs to know about a product it just upserted. Each hash is of what the stored
// value was built from, and nil when the sync has not built it yet.
type SyncedProduct struct {
	ID             uuid.UUID
	AttributesHash *string
	EmbeddingHash  *string
}

type productRepository struct {
	db *sql.DB
}

func NewProductRepository(database *sql.DB) ProductRepository {
	return &productRepository{db: database}
}

func (r *productRepository) Exists(ctx context.Context, productID uuid.UUID) (bool, error) {
	var exists bool
	err := r.db.QueryRowContext(ctx, `
		SELECT EXISTS(SELECT 1 FROM products WHERE id = $1)
	`, productID).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("check product %s exists: %w", productID, err)
	}
	return exists, nil
}

func (r *productRepository) GetEmbedding(ctx context.Context, productID uuid.UUID) ([]float32, models.ProductSlot, error) {
	var embedding *pgvector.Vector
	var slot models.ProductSlot
	err := r.db.QueryRowContext(ctx, `
		SELECT embedding, slot
		FROM products
		WHERE id = $1
	`, productID).Scan(&embedding, &slot)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, "", errs.ErrNotFound
	}
	if err != nil {
		return nil, "", fmt.Errorf("get embedding of product %s: %w", productID, err)
	}
	if embedding == nil {
		return nil, slot, nil
	}
	return embedding.Slice(), slot, nil
}

func (r *productRepository) GetAverageEmbedding(ctx context.Context, productIDs []uuid.UUID) ([]float32, error) {
	var embedding *pgvector.Vector
	// avg skips NULL embeddings, and is NULL when every one is
	err := r.db.QueryRowContext(ctx, `
		SELECT avg(embedding)
		FROM products
		WHERE id = ANY($1)
	`, productIDs).Scan(&embedding)
	if err != nil {
		return nil, fmt.Errorf("average embeddings of %d products: %w", len(productIDs), err)
	}
	if embedding == nil {
		return nil, nil
	}
	return embedding.Slice(), nil
}

func (r *productRepository) FindPurchaseInfo(ctx context.Context, userID uuid.UUID, productIDs []uuid.UUID) (map[uuid.UUID]models.ProductPurchaseInfo, error) {
	rows, err := r.db.QueryContext(ctx, `
		SELECT
			p.id,
			EXISTS (SELECT 1 FROM owned_products o WHERE o.user_id = $1 AND o.product_id = p.id),
			p.active,
			(
				SELECT v.shopify_id FROM product_variants v
				WHERE v.product_id = p.id AND v.available
				ORDER BY v.position, v.id
				LIMIT 1
			)
		FROM products p
		WHERE p.id = ANY($2)
	`, userID, productIDs)
	if err != nil {
		return nil, fmt.Errorf("query purchase info for user %s: %w", userID, err)
	}
	defer func() { _ = rows.Close() }()

	infos := make(map[uuid.UUID]models.ProductPurchaseInfo)
	for rows.Next() {
		var productID uuid.UUID
		var info models.ProductPurchaseInfo
		if err := rows.Scan(&productID, &info.Owned, &info.Active, &info.VariantShopifyID); err != nil {
			return nil, fmt.Errorf("scan purchase info: %w", err)
		}
		infos[productID] = info
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate purchase info for user %s: %w", userID, err)
	}
	return infos, nil
}

func (r *productRepository) FindActiveBirdieAndClaireProducts(ctx context.Context, productIDs []uuid.UUID) ([]models.ProductResponse, error) {
	rows, err := r.db.QueryContext(ctx, `
		SELECT p.id, p.shopify_id, p.handle, p.title, p.product_type, p.slot, p.source, p.tags, NULLIF(p.secondary_type, ''), p.created_at,
			p.updated_at, first_image.url
		FROM products p
		LEFT JOIN LATERAL (
			SELECT pi.url
			FROM product_images pi
			WHERE pi.product_id = p.id
			ORDER BY `+showcaseImageOrder+`
			LIMIT 1
		) first_image ON true
		WHERE p.id = ANY($1::uuid[]) AND p.active AND p.source = 'birdie_and_claire'
			AND `+showcasePick+`
		ORDER BY array_position($1::uuid[], p.id), p.id
	`, productIDs)
	if err != nil {
		return nil, fmt.Errorf("find active birdie and claire products among %d: %w", len(productIDs), err)
	}
	defer func() { _ = rows.Close() }()

	products := make([]models.ProductResponse, 0, len(productIDs))
	for rows.Next() {
		var product models.ProductResponse
		if err := rows.Scan(productScanTargets(&product)...); err != nil {
			return nil, fmt.Errorf("scan active birdie and claire product: %w", err)
		}
		products = append(products, product)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate active birdie and claire products: %w", err)
	}
	return products, nil
}

func (r *productRepository) FindSimilar(ctx context.Context, params FindSimilarParams) ([]ScoredProduct, error) {
	pickBonus := float64(typePickBonus)
	if params.Slot == models.SlotTop {
		pickBonus = necklinePickBonus
	}
	rows, err := r.db.QueryContext(ctx, `
		-- Ranked and limited before the image join, so only the returned products look up an image.
		WITH ranked AS (
			SELECT p.id, p.shopify_id, p.handle, p.title, p.product_type, p.slot, p.source, p.tags,
				NULLIF(p.secondary_type, '') AS secondary_type, p.created_at, p.updated_at,
				-- <=> is pgvector's cosine distance, so smaller means more similar.
				(p.embedding <=> $1)
					- $4::float8 * (SELECT count(*) FROM unnest(all_tags.tags) tag WHERE tag = ANY($5::text[]))
					-- only the slot's own type is ever set, so the first non-null one is the product's type
					- $8::float8 * COALESCE(COALESCE(p.attributes->>'neckline_type', p.attributes->>'bottom_type', p.attributes->>'shoe_type')
						= ANY($9::text[]), false)::int
					+ $13::float8 * (p.source = 'basic')::int AS score
			FROM products p
			CROSS JOIN LATERAL (
				-- stored tags keep the catalog's casing, so they are lowered; labeled tags are already lowercase
				SELECT array_agg(DISTINCT tag) AS tags,
					-- a product is sold in every color it lists, so offering one never rules it out
					array_agg(DISTINCT tag) FILTER (WHERE excludable) AS excludable_tags
				FROM (
					SELECT lower(store_tag), true FROM unnest(p.tags) store_tag
					UNION ALL
					SELECT jsonb_array_elements_text(tag_list), name <> 'colors' FROM jsonb_each(p.attributes->'tags') labels(name, tag_list)
					UNION ALL
					-- a labeled type is a tag too, so "no heels" removes products with shoe_type heels
					SELECT p.attributes->>type_key, true FROM unnest(ARRAY['shoe_type', 'bottom_type', 'neckline_type']) type_key
					WHERE p.attributes->>type_key IS NOT NULL
				) every_tag(tag, excludable)
			) all_tags
			WHERE p.embedding IS NOT NULL
				AND p.active
				AND `+showcasePick+`
				AND p.slot = $2
				-- a NULL list matches no tag
				AND NOT EXISTS (SELECT 1 FROM unnest(all_tags.excludable_tags) tag WHERE tag = ANY($3::text[]))
				-- <> ALL over a NULL array is NULL and would drop every row, so a nil list becomes an empty one
				AND p.id <> ALL(COALESCE($7::uuid[], '{}'))
				-- an unlabeled (NULL) anchor keeps the whole slot; a labeled one keeps only candidates with its exact value, so
				-- '' matches '' and unlabeled candidates drop out
				AND ($10::uuid IS NULL OR p.secondary_type IS NOT DISTINCT FROM
					COALESCE((SELECT anchor.secondary_type FROM products anchor WHERE anchor.id = $10), p.secondary_type))
				AND `+secondaryTypeConditions("$11", "$12")+`
				AND ($14::product_source IS NULL OR p.source = $14)
			ORDER BY score, p.id
			LIMIT $6
		)
		SELECT r.id, r.shopify_id, r.handle, r.title, r.product_type, r.slot, r.source, r.tags, r.secondary_type, r.created_at,
			r.updated_at, first_image.url, r.score
		FROM ranked r
		LEFT JOIN LATERAL (
			SELECT pi.url
			FROM product_images pi
			WHERE pi.product_id = r.id
			ORDER BY `+showcaseImageOrder+`
			LIMIT 1
		) first_image ON true
		ORDER BY r.score, r.id
	`, pgvector.NewVector(params.Embedding), params.Slot, params.ExcludeTags, bonusPerTag, params.NiceTags, params.Limit,
		params.ExcludeProductIDs, pickBonus, params.TypePicks, params.SameSecondaryTypeAs, params.SecondaryTypes,
		params.ExcludeSecondaryTypes, basicPenalty, params.Source)
	if err != nil {
		return nil, fmt.Errorf("find similar products in slot %s: %w", params.Slot, err)
	}
	defer func() { _ = rows.Close() }()

	products := make([]ScoredProduct, 0)
	for rows.Next() {
		var scored ScoredProduct
		if err := rows.Scan(
			&scored.Product.ID,
			&scored.Product.ShopifyID,
			&scored.Product.Handle,
			&scored.Product.Title,
			&scored.Product.ProductType,
			&scored.Product.Slot,
			&scored.Product.Source,
			&scored.Product.Tags,
			&scored.Product.SecondaryType,
			&scored.Product.CreatedAt,
			&scored.Product.UpdatedAt,
			&scored.Product.ImageURL,
			&scored.Score,
		); err != nil {
			return nil, fmt.Errorf("scan similar product in slot %s: %w", params.Slot, err)
		}
		products = append(products, scored)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate similar products in slot %s: %w", params.Slot, err)
	}
	return products, nil
}

func (r *productRepository) UpsertShopifyProduct(ctx context.Context, product shopify.ShopifyProduct, slot models.ProductSlot) (SyncedProduct, error) {
	var synced SyncedProduct
	err := r.db.QueryRowContext(ctx, `
		WITH upserted AS (
			INSERT INTO products (shopify_id, handle, title, product_type, tags, slot, source)
			VALUES ($1, $2, $3, NULLIF($4, ''), $5, $6, 'birdie_and_claire')
			ON CONFLICT (shopify_id) DO UPDATE SET
				handle = EXCLUDED.handle,
				title = EXCLUDED.title,
				product_type = EXCLUDED.product_type,
				tags = EXCLUDED.tags,
				slot = EXCLUDED.slot,
				-- the old type may not exist in the new slot, so it waits for the next label as unknown
				secondary_type = CASE WHEN products.slot IS DISTINCT FROM EXCLUDED.slot THEN NULL ELSE products.secondary_type END,
				active = true,
				updated_at = now()
			-- an unchanged product keeps its updated_at, so a rerun changes nothing
			WHERE (products.handle, products.title, products.product_type, products.tags, products.slot, products.active)
				IS DISTINCT FROM (EXCLUDED.handle, EXCLUDED.title, EXCLUDED.product_type, EXCLUDED.tags, EXCLUDED.slot, true)
			RETURNING id, attributes_hash, embedding_hash
		)
		SELECT id, attributes_hash, embedding_hash FROM upserted
		UNION ALL
		-- the skipped update returns no row, and this select still sees the row as it was before the statement
		SELECT id, attributes_hash, embedding_hash FROM products WHERE shopify_id = $1 AND NOT EXISTS (SELECT 1 FROM upserted)
	`, product.ID, product.Handle, product.Title, product.ProductType, product.Tags, slot).Scan(
		&synced.ID, &synced.AttributesHash, &synced.EmbeddingHash)
	if err != nil {
		return SyncedProduct{}, fmt.Errorf("upsert shopify product %d: %w", product.ID, err)
	}
	return synced, nil
}

func (r *productRepository) UpsertBasic(ctx context.Context, basic models.Basic) (SyncedProduct, error) {
	var synced SyncedProduct
	err := r.db.QueryRowContext(ctx, `
		WITH upserted AS (
			INSERT INTO products (id, title, product_type, tags, slot, source, attributes, secondary_type)
			VALUES ($1, $2, $3, '{}', $4, 'basic', $5, $6)
			ON CONFLICT (id) DO UPDATE SET
				title = EXCLUDED.title,
				product_type = EXCLUDED.product_type,
				slot = EXCLUDED.slot,
				attributes = EXCLUDED.attributes,
				secondary_type = EXCLUDED.secondary_type,
				active = true,
				updated_at = now()
			-- an unchanged basic keeps its updated_at, so a rerun changes nothing
			WHERE (products.title, products.product_type, products.slot, products.attributes, products.secondary_type, products.active)
				IS DISTINCT FROM (EXCLUDED.title, EXCLUDED.product_type, EXCLUDED.slot, EXCLUDED.attributes, EXCLUDED.secondary_type, true)
			RETURNING id, attributes_hash, embedding_hash
		)
		SELECT id, attributes_hash, embedding_hash FROM upserted
		UNION ALL
		-- the skipped update returns no row, and this select still sees the row as it was before the statement
		SELECT id, attributes_hash, embedding_hash FROM products WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM upserted)
	`, basic.ID, basic.Name, basic.ProductType, basic.Slot, basic.ProductAttributes, basic.SecondaryType).Scan(
		&synced.ID, &synced.AttributesHash, &synced.EmbeddingHash)
	if err != nil {
		return SyncedProduct{}, fmt.Errorf("upsert basic %s: %w", basic.ID, err)
	}
	return synced, nil
}

func (r *productRepository) SaveLabels(ctx context.Context, productID uuid.UUID, attributes models.ProductAttributes, secondaryType *string, attributesHash string) error {
	_, err := r.db.ExecContext(ctx, `
		UPDATE products
		-- '' records that the product was labeled and has no type
		SET attributes = $2, secondary_type = COALESCE($3, ''), attributes_hash = $4
		WHERE id = $1
	`, productID, attributes, secondaryType, attributesHash)
	if err != nil {
		return fmt.Errorf("save labels of product %s: %w", productID, err)
	}
	return nil
}

func (r *productRepository) SaveEmbedding(ctx context.Context, productID uuid.UUID, embedding []float32, embeddingHash string) error {
	_, err := r.db.ExecContext(ctx, `
		UPDATE products
		SET embedding = $2, embedding_hash = $3
		WHERE id = $1
	`, productID, pgvector.NewVector(embedding), embeddingHash)
	if err != nil {
		return fmt.Errorf("save embedding of product %s: %w", productID, err)
	}
	return nil
}

func (r *productRepository) ClearEmbedding(ctx context.Context, productID uuid.UUID) error {
	_, err := r.db.ExecContext(ctx, `
		UPDATE products
		SET embedding = NULL, embedding_hash = NULL
		WHERE id = $1 AND embedding IS NOT NULL
	`, productID)
	if err != nil {
		return fmt.Errorf("clear embedding of product %s: %w", productID, err)
	}
	return nil
}

func (r *productRepository) DeactivateShopifyProductsExcept(ctx context.Context, keepShopifyIDs []int64) (int64, error) {
	result, err := r.db.ExecContext(ctx, `
		UPDATE products
		SET active = false, updated_at = now()
		WHERE active AND source = 'birdie_and_claire' AND shopify_id <> ALL($1::bigint[])
	`, keepShopifyIDs)
	if err != nil {
		return 0, fmt.Errorf("deactivate shopify products: %w", err)
	}
	deactivated, err := result.RowsAffected()
	if err != nil {
		return 0, fmt.Errorf("count deactivated shopify products: %w", err)
	}
	return deactivated, nil
}

func (r *productRepository) ListUnownedProducts(ctx context.Context, userID uuid.UUID, params pagination.CursorParams) (pagination.Page[models.ProductResponse], error) {
	return listProductPage(ctx, r.db, func([]string) string {
		return `
			SELECT p.id, p.created_at AS sorted_at
			FROM products p
			WHERE NOT EXISTS (SELECT 1 FROM owned_products op WHERE op.user_id = $1 AND op.product_id = p.id)
				AND ` + showcasePick + `
		`
	}, userID, params, func(product models.ProductResponse, _ time.Time, _ bool) models.ProductResponse {
		return product
	})
}

func (r *productRepository) ListBirdieAndClaireProducts(ctx context.Context, userID uuid.UUID, filter models.BirdieAndClaireProductFilter, params pagination.CursorParams) (models.BirdieAndClaireProductPage, error) {
	matchingRows, matchingArgs := birdieAndClaireMatchingRows(filter)

	page, err := listProductPage(ctx, r.db, matchingRows, userID, params, func(product models.ProductResponse, _ time.Time, owned bool) models.BirdieAndClaireProductResponse {
		return models.BirdieAndClaireProductResponse{ProductResponse: product, Owned: owned}
	}, matchingArgs...)
	if err != nil {
		return models.BirdieAndClaireProductPage{}, err
	}

	// $1 is the user ID, so the filter's placeholders start at $2.
	placeholders := numberedPlaceholders(2, len(matchingArgs))
	query := `SELECT count(*) FROM (` + matchingRows(placeholders) + `) source`
	args := append([]any{userID}, matchingArgs...)

	var total int
	if err := r.db.QueryRowContext(ctx, query, args...).Scan(&total); err != nil {
		return models.BirdieAndClaireProductPage{}, fmt.Errorf("count birdie and claire products for user %s: %w", userID, err)
	}
	return models.BirdieAndClaireProductPage{Page: page, Total: total}, nil
}

func (r *productRepository) HasBirdieAndClaireProducts(ctx context.Context, userID uuid.UUID, filter models.BirdieAndClaireProductFilter) (bool, error) {
	matchingRows, matchingArgs := birdieAndClaireMatchingRows(filter)

	// $1 is the user ID, so the filter's placeholders start at $2.
	placeholders := numberedPlaceholders(2, len(matchingArgs))
	query := `SELECT EXISTS (` + matchingRows(placeholders) + `)`
	args := append([]any{userID}, matchingArgs...)

	var exists bool
	if err := r.db.QueryRowContext(ctx, query, args...).Scan(&exists); err != nil {
		return false, fmt.Errorf("check birdie and claire products exist for user %s: %w", userID, err)
	}
	return exists, nil
}

func (r *productRepository) FindSimilarBirdieAndClaireProducts(ctx context.Context, userID uuid.UUID, filter models.BirdieAndClaireProductFilter, embedding []float32, excludeIDs []uuid.UUID, limit int) ([]models.BirdieAndClaireProductResponse, error) {
	matchingRows, matchingArgs := birdieAndClaireMatchingRows(filter)

	// $1 to $4 are the user ID, embedding, limit and excluded IDs, so the filter's placeholders start at $5.
	placeholders := numberedPlaceholders(5, len(matchingArgs))
	query := `
		-- Ranked and limited before the image join, so only the returned products look up an image.
		WITH ranked AS (
			SELECT p.id, p.shopify_id, p.handle, p.title, p.product_type, p.slot, p.source, p.tags,
				NULLIF(p.secondary_type, '') AS secondary_type, p.created_at, p.updated_at,
				-- <=> is pgvector's cosine distance, so smaller means more similar.
				p.embedding <=> $2 AS distance
			FROM (` + matchingRows(placeholders) + `) source
			JOIN products p ON p.id = source.id
			WHERE p.embedding IS NOT NULL
				-- <> ALL over a NULL array is NULL, so no excluded IDs becomes an empty list
				AND p.id <> ALL(COALESCE($4::uuid[], '{}'))
			ORDER BY distance, p.id
			LIMIT $3
		)
		SELECT r.id, r.shopify_id, r.handle, r.title, r.product_type, r.slot, r.source, r.tags, r.secondary_type, r.created_at,
			r.updated_at, first_image.url,
			EXISTS (SELECT 1 FROM owned_products op WHERE op.user_id = $1 AND op.product_id = r.id)
		FROM ranked r
		LEFT JOIN LATERAL (
			SELECT pi.url
			FROM product_images pi
			WHERE pi.product_id = r.id
			ORDER BY ` + showcaseImageOrder + `
			LIMIT 1
		) first_image ON true
		ORDER BY r.distance, r.id
	`
	args := append([]any{userID, pgvector.NewVector(embedding), limit, excludeIDs}, matchingArgs...)

	rows, err := r.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("find similar birdie and claire products for user %s: %w", userID, err)
	}
	defer func() { _ = rows.Close() }()

	// Non-nil so an empty list encodes as [] rather than null.
	products := make([]models.BirdieAndClaireProductResponse, 0, limit)
	for rows.Next() {
		product := models.BirdieAndClaireProductResponse{Similar: true}
		if err := rows.Scan(append(productScanTargets(&product.ProductResponse), &product.Owned)...); err != nil {
			return nil, fmt.Errorf("find similar birdie and claire products for user %s: scan: %w", userID, err)
		}
		products = append(products, product)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("find similar birdie and claire products for user %s: iterate: %w", userID, err)
	}
	return products, nil
}

// birdieAndClaireMatchingRows is the row source of the catalog products that match filter, and the args for its
// placeholders.
func birdieAndClaireMatchingRows(filter models.BirdieAndClaireProductFilter) (productRowSource, []any) {
	searching := len(filter.SearchWords) > 0

	matchingRows := func(sourceParams []string) string {
		slots, productType, excludeProductType := sourceParams[0], sourceParams[1], sourceParams[2]
		secondaryTypes, excludeSecondaryTypes, ownedOnly := sourceParams[3], sourceParams[4], sourceParams[5]
		source := `
			SELECT p.id, p.created_at AS sorted_at
			FROM products p
			WHERE p.source = 'birdie_and_claire'
				AND p.active
				AND ` + showcasePick + `
				AND p.slot::text = ANY(` + slots + `::text[])
				AND ` + productTypeConditions(productType, excludeProductType) + `
				AND ` + secondaryTypeConditions(secondaryTypes, excludeSecondaryTypes) + `
				AND (NOT ` + ownedOnly + `::bool
					OR EXISTS (SELECT 1 FROM owned_products op WHERE op.user_id = $1 AND op.product_id = p.id))
		`
		if searching {
			wordPatterns := sourceParams[6]
			// The leading space lets the first word match, and '_-' are models.SplitSearchWords' breaks.
			source += `
				AND translate(' ' || concat_ws(' ', p.title, p.product_type, p.secondary_type, array_to_string(p.tags, ' ')), '_-', '  ')
					ILIKE ALL(` + wordPatterns + `::text[])
			`
		}
		return source
	}

	matchingArgs := []any{filter.Slots, filter.ProductType, filter.ExcludeProductType, filter.SecondaryTypes,
		filter.ExcludeSecondaryTypes, filter.OwnedOnly}
	if searching {
		matchingArgs = append(matchingArgs, wordPatterns(filter.SearchWords))
	}
	return matchingRows, matchingArgs
}

// likeEscaper escapes ILIKE's wildcards, so a word only matches itself.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// wordPatterns turns each word into an ILIKE pattern for a word starting with it.
func wordPatterns(words []string) []string {
	patterns := make([]string, 0, len(words))
	for _, word := range words {
		patterns = append(patterns, "% "+likeEscaper.Replace(word)+"%")
	}
	return patterns
}

// productTypeConditions is the SQL for a models.ProductTypeFilter on products p, given its two placeholders.
// product_type is NULL for some products, and productTypeIs keeps those when a type is excluded.
func productTypeConditions(productType, excludeProductType string) string {
	return `(` + productType + `::text = '' OR ` + productTypeIs(productType+`::text`) + `)
		AND (` + excludeProductType + `::text = '' OR NOT ` + productTypeIs(excludeProductType+`::text`) + `)`
}

// productTypeIs is the SQL that keeps a product p of productType, a SQL text expression. The store leaves some
// sweaters untyped, so for Sweaters a product with no type labeled sweater, cardigan or poncho counts too. It is never
// NULL, so NOT (...) leaves out exactly the products it keeps: IS NOT DISTINCT FROM is false for a NULL product_type,
// and COALESCE keeps an unlabeled product's label check false.
func productTypeIs(productType string) string {
	return `(p.product_type IS NOT DISTINCT FROM ` + productType + `
		OR (` + productType + ` = 'Sweaters' AND p.product_type IS NULL
			AND COALESCE(p.secondary_type, '') IN ('sweater', 'cardigan', 'poncho')))`
}

// secondaryTypeConditions is the SQL for a models.SecondaryTypeFilter on products p, shared so a card filters alike in
// the catalog list and slot suggestions.
func secondaryTypeConditions(secondaryTypes, excludeSecondaryTypes string) string {
	// a nil list arrives as NULL, which would drop every row, so each list is coalesced
	return `(COALESCE(cardinality(` + secondaryTypes + `::text[]), 0) = 0 OR p.secondary_type = ANY(` + secondaryTypes + `::text[]))
		-- an unlabeled top (NULL) and a plain one ('') both stay in
		AND COALESCE(p.secondary_type, '') <> ALL(COALESCE(` + excludeSecondaryTypes + `::text[], '{}'))`
}

// productRowSource selects a product list's rows as (id, sorted_at). It may use $1, the user's ID, and gets one
// placeholder per extra query arg, in order, so it never has to count the arguments that come before them. The SQL it
// returns is always built from constants in this package, never from input.
type productRowSource func(sourceParams []string) string

// numberedPlaceholders returns count placeholders starting at $first.
func numberedPlaceholders(first, count int) []string {
	placeholders := make([]string, 0, count)
	for position := first; position < first+count; position++ {
		placeholders = append(placeholders, fmt.Sprintf("$%d", position))
	}
	return placeholders
}

// listProductPage is the paging query behind every product list. rowSource picks the rows and gets a placeholder for
// each of sourceArgs. Rows come newest sorted_at first, then by id, and toItem shapes each one for the response, given
// whether the user owns the product.
func listProductPage[T any](
	ctx context.Context,
	db *sql.DB,
	rowSource productRowSource,
	userID uuid.UUID,
	params pagination.CursorParams,
	toItem func(product models.ProductResponse, sortedAt time.Time, owned bool) T,
	sourceArgs ...any,
) (pagination.Page[T], error) {
	afterSortedAt, err := params.After().Time("sorted_at")
	if err != nil {
		return pagination.Page[T]{}, fmt.Errorf("list products for user %s: after cursor sorted_at: %w", userID, err)
	}
	afterID, err := params.After().UUID("id")
	if err != nil {
		return pagination.Page[T]{}, fmt.Errorf("list products for user %s: after cursor id: %w", userID, err)
	}

	// $1 to $4 are the user ID, cursor and page size, so the row source's placeholders start at $5.
	placeholders := numberedPlaceholders(5, len(sourceArgs))
	query := `
		-- Paged before the product and image joins, so only the returned rows look them up.
		WITH page AS (
			SELECT id, sorted_at
			FROM (` + rowSource(placeholders) + `) source
			WHERE ($2::timestamptz IS NULL OR (sorted_at, id) < ($2::timestamptz, $3::uuid))
			ORDER BY sorted_at DESC, id DESC
			LIMIT $4
		)
		SELECT p.id, p.shopify_id, p.handle, p.title, p.product_type, p.slot, p.source, p.tags, NULLIF(p.secondary_type, ''), p.created_at,
			p.updated_at, first_image.url, page.sorted_at,
			EXISTS (SELECT 1 FROM owned_products op WHERE op.user_id = $1 AND op.product_id = p.id)
		FROM page
		JOIN products p ON p.id = page.id
		LEFT JOIN LATERAL (
			SELECT pi.url
			FROM product_images pi
			WHERE pi.product_id = p.id
			ORDER BY ` + showcaseImageOrder + `
			LIMIT 1
		) first_image ON true
		ORDER BY page.sorted_at DESC, page.id DESC
	`
	args := append([]any{userID, afterSortedAt, afterID, params.Limit + 1}, sourceArgs...)

	rows, err := db.QueryContext(ctx, query, args...)
	if err != nil {
		return pagination.Page[T]{}, fmt.Errorf("list products for user %s: %w", userID, err)
	}
	defer func() { _ = rows.Close() }()

	type row struct {
		product  models.ProductResponse
		sortedAt time.Time
		owned    bool
	}
	fetched := make([]row, 0, params.Limit+1)
	for rows.Next() {
		var next row
		if err := rows.Scan(append(productScanTargets(&next.product), &next.sortedAt, &next.owned)...); err != nil {
			return pagination.Page[T]{}, fmt.Errorf("list products for user %s: scan: %w", userID, err)
		}
		fetched = append(fetched, next)
	}
	if err := rows.Err(); err != nil {
		return pagination.Page[T]{}, fmt.Errorf("list products for user %s: iterate: %w", userID, err)
	}

	pageRows, hasMore := pagination.Split(fetched, params.Limit)
	// Non-nil so an empty page encodes as [] rather than null.
	items := make([]T, 0, len(pageRows))
	for _, pageRow := range pageRows {
		items = append(items, toItem(pageRow.product, pageRow.sortedAt, pageRow.owned))
	}
	page := pagination.Page[T]{Items: items, HasMore: hasMore}
	if !hasMore {
		return page, nil
	}

	last := pageRows[len(pageRows)-1]
	nextCursor, err := pagination.CursorFields{"sorted_at": last.sortedAt, "id": last.product.ID}.Encode()
	if err != nil {
		return pagination.Page[T]{}, fmt.Errorf("list products for user %s: encode cursor: %w", userID, err)
	}
	page.NextCursor = &nextCursor
	return page, nil
}

// productScanTargets matches the product columns, id through the first image's url, in select order.
func productScanTargets(product *models.ProductResponse) []any {
	return []any{
		&product.ID,
		&product.ShopifyID,
		&product.Handle,
		&product.Title,
		&product.ProductType,
		&product.Slot,
		&product.Source,
		// text[] scans into []string.
		&product.Tags,
		&product.SecondaryType,
		&product.CreatedAt,
		&product.UpdatedAt,
		&product.ImageURL,
	}
}
