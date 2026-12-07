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
	"birdie-and-claire/internal/utils/pagination"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
)

// AddOwnedProducts' statement can raise 23503 on either key; an unknown product is the client's fault.
const (
	ownedProductProductFKey = "owned_products_product_id_fkey"
	ownedProductUserFKey    = "owned_products_user_id_fkey"
)

type OwnedProductRepository interface {
	// ListOwnedProducts lists the products userID owns in any of categories, or every one when it is empty, most
	// recently added first. Unlike the catalog list, it keeps demo and inactive products.
	ListOwnedProducts(ctx context.Context, userID uuid.UUID, categories []models.ProductCategory, params pagination.CursorParams) (pagination.Page[models.OwnedProductResponse], error)
	// AddOwnedProducts skips products userID already owns, so adding one twice changes nothing.
	AddOwnedProducts(ctx context.Context, userID uuid.UUID, productIDs []uuid.UUID) error
	// UpdateOwnedProducts adds addIDs and removes removeIDs in one statement, so both apply or neither does. Adding a
	// product userID already owns, or removing one it doesn't, changes nothing.
	UpdateOwnedProducts(ctx context.Context, userID uuid.UUID, addIDs, removeIDs []uuid.UUID) error
	// RemoveOwnedProduct returns ErrNotFound when userID doesn't own the product.
	RemoveOwnedProduct(ctx context.Context, userID uuid.UUID, productID uuid.UUID) error
}

type ownedProductRepository struct {
	db *sql.DB
}

func NewOwnedProductRepository(database *sql.DB) OwnedProductRepository {
	return &ownedProductRepository{db: database}
}

func (r *ownedProductRepository) ListOwnedProducts(ctx context.Context, userID uuid.UUID, categories []models.ProductCategory, params pagination.CursorParams) (pagination.Page[models.OwnedProductResponse], error) {
	rowSource := func(sourceParams []string) string {
		// A nil categories arrives as NULL, whose cardinality is NULL too.
		return `
			SELECT op.product_id AS id, op.created_at AS sorted_at
			FROM owned_products op
			JOIN products p ON p.id = op.product_id
			WHERE op.user_id = $1
				AND (coalesce(cardinality(` + sourceParams[0] + `::text[]), 0) = 0 OR ` + categoryConditions(sourceParams[0]) + `)
		`
	}

	return listProductPage(ctx, r.db, rowSource, userID, params, func(product models.ProductResponse, addedAt time.Time, _ bool) models.OwnedProductResponse {
		return models.OwnedProductResponse{ProductResponse: product, AddedAt: addedAt}
	}, categories)
}

// labeledOrTypedSweater is a product p typed Sweaters, or untyped and labeled as one, the same rule the catalog's
// product_type=Sweaters applies.
const labeledOrTypedSweater = `(p.product_type IS NOT DISTINCT FROM 'Sweaters' OR (` + labeledSweater + `))`

// categoryRules is the SQL condition on products p for each models.ProductCategory. The frontend's catalogTabs filters
// the Add Items tabs by the same rules, so a change here goes there too.
var categoryRules = map[models.ProductCategory]string{
	models.CategoryTops:        `p.slot = 'top' AND NOT ` + labeledOrTypedSweater,
	models.CategorySweaters:    `p.slot = 'top' AND ` + labeledOrTypedSweater,
	models.CategoryBottoms:     `p.slot = 'bottom'`,
	models.CategoryJumpsuits:   `p.slot = 'one_piece'`,
	models.CategoryAccessories: `p.slot = 'accessory'`,
	models.CategoryShoes:       `p.slot = 'shoe'`,
}

// categoryConditions is the SQL that keeps a product p in any of the categories in the categories placeholder.
func categoryConditions(categories string) string {
	conditions := make([]string, 0, len(models.ProductCategories))
	for _, category := range models.ProductCategories {
		conditions = append(conditions, `('`+string(category)+`' = ANY(`+categories+`::text[]) AND `+categoryRules[category]+`)`)
	}
	return `(` + strings.Join(conditions, " OR ") + `)`
}

func (r *ownedProductRepository) AddOwnedProducts(ctx context.Context, userID uuid.UUID, productIDs []uuid.UUID) error {
	_, err := r.db.ExecContext(ctx, `
		INSERT INTO owned_products (user_id, product_id)
		SELECT $1, unnest($2::uuid[])
		ON CONFLICT (user_id, product_id) DO NOTHING
	`, userID, productIDs)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == foreignKeyViolation && pgErr.ConstraintName == ownedProductProductFKey {
		return fmt.Errorf("add owned products for user %s: unknown product: %w", userID, errs.ErrConflict)
	}
	if errors.As(err, &pgErr) && pgErr.Code == foreignKeyViolation && pgErr.ConstraintName == ownedProductUserFKey {
		return fmt.Errorf("add owned products: unknown user %s: %w", userID, errs.ErrNotFound)
	}
	if err != nil {
		return fmt.Errorf("add owned products for user %s: %w", userID, err)
	}
	return nil
}

func (r *ownedProductRepository) UpdateOwnedProducts(ctx context.Context, userID uuid.UUID, addIDs, removeIDs []uuid.UUID) error {
	_, err := r.db.ExecContext(ctx, `
		WITH removed AS (
			DELETE FROM owned_products
			WHERE user_id = $1 AND product_id = ANY($3::uuid[])
		)
		INSERT INTO owned_products (user_id, product_id)
		SELECT $1, unnest($2::uuid[])
		ON CONFLICT (user_id, product_id) DO NOTHING
	`, userID, addIDs, removeIDs)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == foreignKeyViolation && pgErr.ConstraintName == ownedProductProductFKey {
		return fmt.Errorf("update owned products for user %s: unknown product: %w", userID, errs.ErrConflict)
	}
	if errors.As(err, &pgErr) && pgErr.Code == foreignKeyViolation && pgErr.ConstraintName == ownedProductUserFKey {
		return fmt.Errorf("update owned products: unknown user %s: %w", userID, errs.ErrNotFound)
	}
	if err != nil {
		return fmt.Errorf("update owned products for user %s: %w", userID, err)
	}
	return nil
}

func (r *ownedProductRepository) RemoveOwnedProduct(ctx context.Context, userID uuid.UUID, productID uuid.UUID) error {
	var removed uuid.UUID
	err := r.db.QueryRowContext(ctx, `
		DELETE FROM owned_products
		WHERE user_id = $1 AND product_id = $2
		RETURNING product_id
	`, userID, productID).Scan(&removed)
	if errors.Is(err, sql.ErrNoRows) {
		return errs.ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("remove owned product %s for user %s: %w", productID, userID, err)
	}
	return nil
}
