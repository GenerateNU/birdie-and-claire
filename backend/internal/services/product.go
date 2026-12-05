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

	"github.com/google/uuid"
)

// searchEmbedTimeout keeps a search from waiting on the embedder's cold start, which can take a minute. The pickers
// search as the user types, so a quick answer without similar products beats a late one.
const searchEmbedTimeout = 5 * time.Second

// ProductService lists the catalog for the authenticated user to pick pieces from.
type ProductService interface {
	ListUnownedProducts(ctx context.Context, params pagination.CursorParams) (pagination.Page[models.ProductResponse], error)
	// ListBirdieAndClaireProducts lists the products that match filter. A search's first page short of the limit is
	// topped up with the filter's products most similar to the search, marked Similar, after the matches.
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

	// Only a first page short of the limit has room. A later page means the first was full, so it had none.
	hasRoom := len(page.Items) < params.Limit && params.Cursor == ""
	if len(filter.SearchWords) == 0 || !hasRoom {
		return page, nil
	}
	return s.topUpWithSimilarProducts(ctx, filter, params.Limit, page)
}

// topUpWithSimilarProducts fills the rest of a search's page with the filter's products most similar to its words,
// after the matches. It returns matched unchanged when no similar product is found or the embedder fails.
func (s *productService) topUpWithSimilarProducts(ctx context.Context, filter models.BirdieAndClaireProductFilter, limit int, matched models.BirdieAndClaireProductPage) (models.BirdieAndClaireProductPage, error) {
	search := strings.Join(filter.SearchWords, " ")
	filter.SearchWords = nil

	// Matches prove the filter holds products; with none, skip Modal unless it does.
	if len(matched.Items) == 0 {
		hasProducts, err := s.repo.Product.HasBirdieAndClaireProducts(ctx, auth.UserID(ctx), filter)
		if err != nil {
			return models.BirdieAndClaireProductPage{}, err
		}
		if !hasProducts {
			return matched, nil
		}
	}

	embedCtx, cancel := context.WithTimeout(ctx, searchEmbedTimeout)
	defer cancel()
	embedding, err := s.embedder.EmbedText(embedCtx, search)
	if err != nil {
		// The user typing on cancels the request, which is no failure.
		if !errors.Is(err, context.Canceled) {
			log.Warn(ctx, "embed search failed, so it returns no similar products", "error", err)
		}
		return matched, nil
	}

	matchedIDs := make([]uuid.UUID, 0, len(matched.Items))
	for _, item := range matched.Items {
		matchedIDs = append(matchedIDs, item.ID)
	}
	similar, err := s.repo.Product.FindSimilarBirdieAndClaireProducts(ctx, auth.UserID(ctx), filter, embedding, matchedIDs, limit-len(matched.Items))
	if err != nil {
		return models.BirdieAndClaireProductPage{}, err
	}
	// Every product can lack an embedding while the catalog sync rebuilds them.
	if len(similar) == 0 {
		return matched, nil
	}

	items := append(matched.Items, similar...)
	return models.BirdieAndClaireProductPage{
		Page:  pagination.Page[models.BirdieAndClaireProductResponse]{Items: items},
		Total: len(items),
	}, nil
}
