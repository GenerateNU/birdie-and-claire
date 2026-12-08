package services

import (
	"context"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/utils/pagination"

	"github.com/google/uuid"
)

// OwnedProductService keeps the catalog products the authenticated user owns.
type OwnedProductService interface {
	ListOwnedProducts(ctx context.Context, categories []models.ProductCategory, params pagination.CursorParams) (pagination.Page[models.OwnedProductResponse], error)
	// AddOwnedProducts fails with errs.ErrConflict when a product is not in the catalog.
	AddOwnedProducts(ctx context.Context, productIDs []uuid.UUID) error
	// UpdateOwnedProducts fails with errs.ErrConflict when an added product is not in the catalog.
	UpdateOwnedProducts(ctx context.Context, addIDs, removeIDs []uuid.UUID) error
	RemoveOwnedProduct(ctx context.Context, productID uuid.UUID) error
	ClearOwnedBirdieAndClaireProducts(ctx context.Context) error
}

type ownedProductService struct {
	repo *repository.Repository
}

func NewOwnedProductService(repo *repository.Repository) OwnedProductService {
	return &ownedProductService{repo: repo}
}

func (s *ownedProductService) ListOwnedProducts(ctx context.Context, categories []models.ProductCategory, params pagination.CursorParams) (pagination.Page[models.OwnedProductResponse], error) {
	return s.repo.OwnedProduct.ListOwnedProducts(ctx, auth.UserID(ctx), categories, params)
}

func (s *ownedProductService) AddOwnedProducts(ctx context.Context, productIDs []uuid.UUID) error {
	return s.repo.OwnedProduct.AddOwnedProducts(ctx, auth.UserID(ctx), productIDs)
}

func (s *ownedProductService) UpdateOwnedProducts(ctx context.Context, addIDs, removeIDs []uuid.UUID) error {
	return s.repo.OwnedProduct.UpdateOwnedProducts(ctx, auth.UserID(ctx), addIDs, removeIDs)
}

func (s *ownedProductService) RemoveOwnedProduct(ctx context.Context, productID uuid.UUID) error {
	return s.repo.OwnedProduct.RemoveOwnedProduct(ctx, auth.UserID(ctx), productID)
}

func (s *ownedProductService) ClearOwnedBirdieAndClaireProducts(ctx context.Context) error {
	return s.repo.OwnedProduct.ClearOwnedBirdieAndClaireProducts(ctx, auth.UserID(ctx))
}
