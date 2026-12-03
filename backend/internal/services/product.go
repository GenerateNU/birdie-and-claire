package services

import (
	"context"
	"errors"
	"strings"
	"time"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/embedder"
	"birdie-and-claire/internal/log"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/utils/pagination"
)

const (
	// similarProductsLimit is how many similar products a search returns: one page of the pickers' grid.
	similarProductsLimit = 24
	// searchEmbedTimeout keeps a search from waiting on the embedder's cold start, which can take a minute. The pickers
	// search as the user types, so a quick empty answer beats a late one.
	searchEmbedTimeout = 5 * time.Second
)

// ProductService lists the catalog for the authenticated user to pick pieces from.
type ProductService interface {
	ListUnownedProducts(ctx context.Context, params pagination.CursorParams) (pagination.Page[models.ProductResponse], error)
	// ListBirdieAndClaireProducts lists the products that match filter. When its search words match none of the
	// filter's products, it returns the ones most similar to the search in meaning instead, marked Similar, on one page.
	ListBirdieAndClaireProducts(ctx context.Context, filter models.BirdieAndClaireProductFilter, params pagination.CursorParams) (models.BirdieAndClaireProductPage, error)
}

type productService struct {
	repo     *repository.Repository
	embedder embedder.Embedder
}

func NewProductService(repo *repository.Repository, emb embedder.Embedder) ProductService {
	return &productService{repo: repo, embedder: emb}
}

func (s *productService) ListUnownedProducts(ctx context.Context, params pagination.CursorParams) (pagination.Page[models.ProductResponse], error) {
	return s.repo.Product.ListUnownedProducts(ctx, auth.UserID(ctx), params)
}

func (s *productService) ListBirdieAndClaireProducts(ctx context.Context, filter models.BirdieAndClaireProductFilter, params pagination.CursorParams) (models.BirdieAndClaireProductPage, error) {
	page, err := s.repo.Product.ListBirdieAndClaireProducts(ctx, auth.UserID(ctx), filter, params)
	if err != nil {
		return models.BirdieAndClaireProductPage{}, err
	}

	// The similar products are one page, so a later page's cursor never asks for them.
	searchMatchedNothing := page.Total == 0 && len(filter.SearchWords) > 0 && params.Cursor == ""
	if !searchMatchedNothing {
		return page, nil
	}
	return s.listSimilarBirdieAndClaireProducts(ctx, filter, page)
}

// listSimilarBirdieAndClaireProducts returns the filter's products most similar to its search words, or unmatched, the
// empty text match, when the filter holds no products or the embedder fails.
func (s *productService) listSimilarBirdieAndClaireProducts(ctx context.Context, filter models.BirdieAndClaireProductFilter, unmatched models.BirdieAndClaireProductPage) (models.BirdieAndClaireProductPage, error) {
	search := strings.Join(filter.SearchWords, " ")
	filter.SearchWords = nil

	hasProducts, err := s.repo.Product.HasBirdieAndClaireProducts(ctx, auth.UserID(ctx), filter)
	if err != nil {
		return models.BirdieAndClaireProductPage{}, err
	}
	if !hasProducts {
		return unmatched, nil
	}

	embedCtx, cancel := context.WithTimeout(ctx, searchEmbedTimeout)
	defer cancel()
	embedding, err := s.embedder.EmbedText(embedCtx, search)
	if err != nil {
		// The user typing on cancels the request, which is no failure.
		if !errors.Is(err, context.Canceled) {
			log.Warn(ctx, "embed search failed, so it returns no similar products", "error", err)
		}
		return unmatched, nil
	}

	products, err := s.repo.Product.FindSimilarBirdieAndClaireProducts(ctx, auth.UserID(ctx), filter, embedding, similarProductsLimit)
	if err != nil {
		return models.BirdieAndClaireProductPage{}, err
	}
	return models.BirdieAndClaireProductPage{
		Page:    pagination.Page[models.BirdieAndClaireProductResponse]{Items: products},
		Total:   len(products),
		Similar: true,
	}, nil
}
