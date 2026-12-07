package services

import (
	"context"
	"fmt"
	"slices"
	"strings"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/log"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/utils/pagination"

	"github.com/google/uuid"
)

// OutfitService saves outfits for the authenticated user, reads them back, and
// shares them by public link.
type OutfitService interface {
	Create(ctx context.Context, params models.CreateOutfitParams) (models.OutfitDetailResponse, error)
	Get(ctx context.Context, id uuid.UUID) (models.OutfitDetailResponse, error)
	Update(ctx context.Context, id uuid.UUID, params models.UpdateOutfitParams) (models.OutfitDetailResponse, error)
	// List fails with errs.ErrNotFound when a collection in collectionIDs is missing or someone else's.
	List(ctx context.Context, collectionIDs []uuid.UUID, params pagination.CursorParams) (models.ListOutfitsResponse, error)
	Share(ctx context.Context, id uuid.UUID) (models.ShareOutfitResponse, error)
	Unshare(ctx context.Context, id uuid.UUID) error
	Delete(ctx context.Context, id uuid.UUID) error
	GetShared(ctx context.Context, id uuid.UUID) (models.SharedOutfitResponse, error)
	// Suggest returns products like each requested product, in its slot and, once it is labeled, with its secondary
	// type, leaving out the outfit's products and the requested ones. A product missing from the catalog fails the call
	// with errs.ErrNotFound.
	Suggest(ctx context.Context, id uuid.UUID, productIDs []uuid.UUID, limit int) (map[uuid.UUID][]models.ProductResponse, error)
	// SuggestForSlot returns the slot's products closest to the average embedding of every product in the saved outfit,
	// leaving those products out and keeping only what params' secondary type filter allows. An outfit whose products
	// have no embeddings gets an empty list.
	SuggestForSlot(ctx context.Context, id uuid.UUID, params models.SuggestForSlotParams) ([]models.ProductResponse, error)
}

type outfitService struct {
	repo    *repository.Repository
	shopURL string
}

func NewOutfitService(repo *repository.Repository, shopURL string) OutfitService {
	return &outfitService{repo: repo, shopURL: shopURL}
}

func (s *outfitService) Create(ctx context.Context, params models.CreateOutfitParams) (models.OutfitDetailResponse, error) {
	userID := auth.UserID(ctx)
	outfit, products, err := s.repo.Outfit.Create(ctx, params, userID)
	if err != nil {
		return models.OutfitDetailResponse{}, err
	}
	return s.buildDetailResponse(ctx, userID, outfit, products)
}

func (s *outfitService) Get(ctx context.Context, id uuid.UUID) (models.OutfitDetailResponse, error) {
	userID := auth.UserID(ctx)
	outfit, products, err := s.repo.Outfit.GetByID(ctx, id, userID)
	if err != nil {
		return models.OutfitDetailResponse{}, err
	}
	return s.buildDetailResponse(ctx, userID, outfit, products)
}

func (s *outfitService) Update(ctx context.Context, id uuid.UUID, params models.UpdateOutfitParams) (models.OutfitDetailResponse, error) {
	userID := auth.UserID(ctx)
	outfit, products, err := s.repo.Outfit.Update(ctx, id, params, userID)
	if err != nil {
		return models.OutfitDetailResponse{}, err
	}
	return s.buildDetailResponse(ctx, userID, outfit, products)
}

// buildDetailResponse adds ownership and cart links to an outfit's products.
func (s *outfitService) buildDetailResponse(ctx context.Context, userID uuid.UUID, outfit models.Outfit, products []models.ProductResponse) (models.OutfitDetailResponse, error) {
	infos, err := s.findPurchaseInfo(ctx, userID, products)
	if err != nil {
		return models.OutfitDetailResponse{}, err
	}

	detailProducts := make([]models.OutfitDetailProductResponse, 0, len(products))
	var cartItems []string
	for _, product := range products {
		info := infos[product.ID]
		detail := models.OutfitDetailProductResponse{ProductResponse: product, Owned: info.Owned}
		if item := cartItem(product, info); item != "" {
			detail.CartURL = s.cartURL(item)
			cartItems = append(cartItems, item)
		}
		detailProducts = append(detailProducts, detail)
	}

	response := models.OutfitDetailResponse{Outfit: outfit, Products: detailProducts}
	if len(cartItems) > 0 {
		response.AddAllToCartURL = s.cartURL(cartItems...)
	}
	return response, nil
}

func (s *outfitService) findPurchaseInfo(ctx context.Context, userID uuid.UUID, products []models.ProductResponse) (map[uuid.UUID]models.ProductPurchaseInfo, error) {
	productIDs := make([]uuid.UUID, 0, len(products))
	for _, product := range products {
		productIDs = append(productIDs, product.ID)
	}
	return s.repo.Product.FindPurchaseInfo(ctx, userID, productIDs)
}

// cartItem returns a product's cart line, or "" when it can't be bought. It can be bought when it is a Birdie & Claire
// product that is active, not owned, and has an available variant.
func cartItem(product models.ProductResponse, info models.ProductPurchaseInfo) string {
	if product.Source != models.SourceBirdieAndClaire || !info.Active || info.Owned || info.VariantShopifyID == nil {
		return ""
	}
	return fmt.Sprintf("%d:1", *info.VariantShopifyID)
}

// cartURL builds a Shopify cart link from lines of variant:quantity.
func (s *outfitService) cartURL(cartItems ...string) string {
	return s.shopURL + "/cart/" + strings.Join(cartItems, ",")
}

func (s *outfitService) List(ctx context.Context, collectionIDs []uuid.UUID, params pagination.CursorParams) (models.ListOutfitsResponse, error) {
	userID := auth.UserID(ctx)
	// nil tells the repository to keep every outfit.
	var inCollections []uuid.UUID
	if len(collectionIDs) > 0 {
		if err := s.repo.Collection.CheckOwned(ctx, collectionIDs, userID); err != nil {
			return models.ListOutfitsResponse{}, err
		}
		inCollections = collectionIDs
	}
	rows, total, err := s.repo.Outfit.List(ctx, userID, inCollections, params)
	if err != nil {
		return models.ListOutfitsResponse{}, err
	}

	outfits, hasMore := pagination.Split(rows, params.Limit)
	response := models.ListOutfitsResponse{
		Page:  pagination.Page[models.OutfitResponse]{Items: outfits, HasMore: hasMore},
		Total: total,
	}
	if !hasMore {
		return response, nil
	}

	last := outfits[len(outfits)-1]
	nextCursor, err := pagination.CursorFields{"created_at": last.CreatedAt, "id": last.ID}.Encode()
	if err != nil {
		return models.ListOutfitsResponse{}, err
	}
	response.NextCursor = &nextCursor
	return response, nil
}

func (s *outfitService) Share(ctx context.Context, id uuid.UUID) (models.ShareOutfitResponse, error) {
	if err := s.repo.Outfit.Share(ctx, id, auth.UserID(ctx)); err != nil {
		return models.ShareOutfitResponse{}, err
	}

	// A path, not a full URL: the frontend knows its own origin, and in a PR preview the backend can't.
	return models.ShareOutfitResponse{URL: "/o/" + id.String()}, nil
}

func (s *outfitService) Unshare(ctx context.Context, id uuid.UUID) error {
	return s.repo.Outfit.Unshare(ctx, id, auth.UserID(ctx))
}

func (s *outfitService) Delete(ctx context.Context, id uuid.UUID) error {
	return s.repo.Outfit.Delete(ctx, id, auth.UserID(ctx))
}

func (s *outfitService) GetShared(ctx context.Context, id uuid.UUID) (models.SharedOutfitResponse, error) {
	outfit, ownerName, products, err := s.repo.Outfit.GetShared(ctx, id)
	if err != nil {
		return models.SharedOutfitResponse{}, err
	}
	// The viewer may not be signed in, and a cart link works for anyone, so no piece counts as owned. uuid.Nil is no
	// user's id.
	infos, err := s.findPurchaseInfo(ctx, uuid.Nil, products)
	if err != nil {
		return models.SharedOutfitResponse{}, err
	}

	sharedProducts := make([]models.SharedOutfitProductResponse, 0, len(products))
	var cartItems []string
	for _, product := range products {
		shared := models.SharedOutfitProductResponse{ProductResponse: product}
		if item := cartItem(product, infos[product.ID]); item != "" {
			shared.CartURL = s.cartURL(item)
			cartItems = append(cartItems, item)
		}
		sharedProducts = append(sharedProducts, shared)
	}

	response := models.SharedOutfitResponse{
		ID:          outfit.ID,
		Name:        outfit.Name,
		Description: outfit.Description,
		Tags:        outfit.Tags,
		OwnerID:     outfit.UserID,
		OwnerName:   ownerName,
		Products:    sharedProducts,
	}
	if len(cartItems) > 0 {
		response.AddAllToCartURL = s.cartURL(cartItems...)
	}
	return response, nil
}

// DescribeSharedOutfit returns generic preview text without exposing the owner's name.
func DescribeSharedOutfit(outfit models.SharedOutfitResponse) string {
	pieces := fmt.Sprintf("%d pieces", len(outfit.Products))
	if len(outfit.Products) == 1 {
		pieces = "1 piece"
	}
	return "An outfit shared on Birdie & Claire · " + pieces
}

func (s *outfitService) Suggest(ctx context.Context, id uuid.UUID, productIDs []uuid.UUID, limit int) (map[uuid.UUID][]models.ProductResponse, error) {
	_, products, err := s.repo.Outfit.GetByID(ctx, id, auth.UserID(ctx))
	if err != nil {
		return nil, err
	}

	excludeProductIDs := slices.Clone(productIDs)
	for _, product := range products {
		excludeProductIDs = append(excludeProductIDs, product.ID)
	}

	suggestions := make(map[uuid.UUID][]models.ProductResponse, len(productIDs))
	for _, productID := range productIDs {
		embedding, slot, err := s.repo.Product.GetEmbedding(ctx, productID)
		if err != nil {
			return nil, err
		}
		if embedding == nil {
			log.Warn(ctx, "product has no embedding, so it gets no suggestions", "outfit", id, "product", productID)
			suggestions[productID] = []models.ProductResponse{}
			continue
		}

		params := repository.FindSimilarParams{
			Embedding:         embedding,
			Slot:              slot,
			ExcludeProductIDs: excludeProductIDs,
			Limit:             limit,
		}
		// a swap keeps the piece's kind (a jacket gets jackets); a bottom or shoe has no kind, so it skips the filter
		if len(models.SecondaryTypesForSlot(slot)) > 0 {
			params.SameSecondaryTypeAs = &productID
		}
		similar, err := s.repo.Product.FindSimilar(ctx, params)
		if err != nil {
			return nil, err
		}
		products := make([]models.ProductResponse, 0, len(similar))
		for _, scored := range similar {
			products = append(products, scored.Product)
		}
		suggestions[productID] = products
	}
	return suggestions, nil
}

func (s *outfitService) SuggestForSlot(ctx context.Context, id uuid.UUID, params models.SuggestForSlotParams) ([]models.ProductResponse, error) {
	_, products, err := s.repo.Outfit.GetByID(ctx, id, auth.UserID(ctx))
	if err != nil {
		return nil, err
	}

	productIDs := make([]uuid.UUID, 0, len(products))
	for _, product := range products {
		productIDs = append(productIDs, product.ID)
	}
	embedding, err := s.repo.Product.GetAverageEmbedding(ctx, productIDs)
	if err != nil {
		return nil, err
	}
	if embedding == nil {
		log.Warn(ctx, "no product in the outfit has an embedding, so the slot gets no suggestions", "outfit", id, "slot", params.Slot)
		return []models.ProductResponse{}, nil
	}

	similar, err := s.repo.Product.FindSimilar(ctx, repository.FindSimilarParams{
		Embedding:           embedding,
		Slot:                params.Slot,
		ExcludeProductIDs:   productIDs,
		SecondaryTypeFilter: params.SecondaryTypeFilter,
		Limit:               params.Limit,
	})
	if err != nil {
		return nil, err
	}
	suggestions := make([]models.ProductResponse, 0, len(similar))
	for _, scored := range similar {
		suggestions = append(suggestions, scored.Product)
	}
	return suggestions, nil
}
