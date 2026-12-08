package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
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
	// ListOwnedProducts lists the products userID owns in any of categories, or every one when it is nil or empty,
	// most recently added first. Unlike the catalog list, it keeps demo and inactive products.
	ListOwnedProducts(ctx context.Context, userID uuid.UUID, categories []models.ProductCategory, params pagination.CursorParams) (pagination.Page[models.OwnedProductResponse], error)
	// AddOwnedProducts skips products userID already owns, so adding one twice changes nothing.
	AddOwnedProducts(ctx context.Context, userID uuid.UUID, productIDs []uuid.UUID) error
	// UpdateOwnedProducts adds addIDs and removes removeIDs in one statement, so both apply or neither does. Adding a
	// product userID already owns, or removing one it doesn't, changes nothing.
	UpdateOwnedProducts(ctx context.Context, userID uuid.UUID, addIDs, removeIDs []uuid.UUID) error
	// RemoveOwnedProduct returns ErrNotFound when userID doesn't own the product.
	RemoveOwnedProduct(ctx context.Context, userID uuid.UUID, productID uuid.UUID) error
	ClearOwnedBirdieAndClaireProducts(ctx context.Context, userID uuid.UUID) error
}

type ownedProductRepository struct {
	db *sql.DB
}

func NewOwnedProductRepository(database *sql.DB) OwnedProductRepository {
	return &ownedProductRepository{db: database}
}

func (r *ownedProductRepository) ListOwnedProducts(ctx context.Context, userID uuid.UUID, categories []models.ProductCategory, params pagination.CursorParams) (pagination.Page[models.OwnedProductResponse], error) {
	rowSource := func(sourceParams []string) string {
		categoriesParam := sourceParams[0]
		// A nil categories arrives as NULL, whose cardinality is NULL too. The frontend's catalogTabs filters the Add
		// Items tabs by the same rules, so a change here goes there too.
		return `
			SELECT op.product_id AS id, op.created_at AS sorted_at
			FROM owned_products op
			JOIN products p ON p.id = op.product_id
			WHERE op.user_id = $1
				AND (coalesce(cardinality(` + categoriesParam + `::text[]), 0) = 0 OR CASE
					WHEN p.slot = 'top' AND ` + productTypeIs(`'Sweaters'`) + ` THEN '` + string(models.CategorySweaters) + `'
					WHEN p.slot = 'top' THEN '` + string(models.CategoryTops) + `'
					WHEN p.slot = 'bottom' THEN '` + string(models.CategoryBottoms) + `'
					WHEN p.slot = 'one_piece' THEN '` + string(models.CategoryJumpsuits) + `'
					WHEN p.slot = 'accessory' THEN '` + string(models.CategoryAccessories) + `'
					WHEN p.slot = 'shoe' THEN '` + string(models.CategoryShoes) + `'
				END = ANY(` + categoriesParam + `::text[]))
		`
	}

	return listProductPage(ctx, r.db, rowSource, userID, params, func(product models.ProductResponse, addedAt time.Time, _ bool) models.OwnedProductResponse {
		return models.OwnedProductResponse{ProductResponse: product, AddedAt: addedAt}
	}, categories)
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

func (r *ownedProductRepository) ClearOwnedBirdieAndClaireProducts(ctx context.Context, userID uuid.UUID) error {
	_, err := r.db.ExecContext(ctx, `
		DELETE FROM owned_products op USING products p
		WHERE op.user_id = $1 AND op.product_id = p.id AND p.source = $2
	`, userID, models.SourceBirdieAndClaire)
	if err != nil {
		return fmt.Errorf("clear owned Birdie & Claire products for user %s: %w", userID, err)
	}
	return nil
}
