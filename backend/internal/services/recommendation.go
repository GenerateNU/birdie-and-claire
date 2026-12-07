package services

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"slices"
	"strings"
	"time"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/embedder"
	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/llm"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"

	"golang.org/x/sync/errgroup"
)

const (
	// outfit n takes every slot's nth product, so this is also the most outfits a request returns
	productsPerSlot = 3
	// the llm client sets no timeout of its own, so a hung gateway would hold the request open
	expandAnswersTimeout = 30 * time.Second
	// subtracted from a one-piece's score before it is compared with its top and bottom, since each is a distance to its
	// own slot's phrase. Tuned 2026-12-07 on prod's 74 products: no value met the choosing rule, so it stays 0. Rerun
	// TestOnePieceEval when the catalog changes; see docs/Style_Preferences_Design.md "One-piece bias".
	onePieceBias = 0.0
)

type slotSearch struct {
	name   models.ProductSlot
	phrase string
	// the shopper's saved picks for this slot's labeled type, such as their necklines for the top
	typePicks             []string
	excludeSecondaryTypes []models.TopSecondaryType
	products              *[]repository.ScoredProduct
}

type RecommendationService interface {
	RecommendProducts(ctx context.Context, request models.RecommendationRequest) (models.RecommendationResponse, error)
}

type recommendationService struct {
	repo     *repository.Repository
	llm      llm.Client
	embedder embedder.Embedder
	// always onePieceBias outside the one-piece eval, which sweeps it
	onePieceBias float64
}

func NewRecommendationService(repo *repository.Repository, llmClient llm.Client, emb embedder.Embedder) RecommendationService {
	return &recommendationService{repo: repo, llm: llmClient, embedder: emb, onePieceBias: onePieceBias}
}

func (s *recommendationService) RecommendProducts(ctx context.Context, request models.RecommendationRequest) (models.RecommendationResponse, error) {
	answers := map[string]string{models.OccasionPromptLabel: request.Occasion}
	for _, detail := range request.Details {
		answers[models.DetailPromptLabels[detail.Key]] = detail.Value
	}

	included, err := s.findIncludedProducts(ctx, request.IncludeProductIDs)
	if err != nil {
		return models.RecommendationResponse{}, err
	}
	hasIncluded := len(request.IncludeProductIDs) > 0

	var stylePreferences *models.StylePreferences
	user, err := s.repo.User.GetByID(ctx, auth.UserID(ctx))
	switch {
	case errors.Is(err, errs.ErrNotFound):
		// a signed-in shopper has no users row until POST /users/me creates it, and so no style preferences
	case err != nil:
		return models.RecommendationResponse{}, err
	default:
		stylePreferences = user.StylePreferences
	}

	var necklinePicks, bottomPicks, shoePicks []string
	// a shopper without saved preferences is assumed not to mind one-pieces
	includeOnePieces := true
	if stylePreferences != nil {
		necklinePicks, bottomPicks, shoePicks = stylePreferences.Neckline, stylePreferences.Bottoms, stylePreferences.Shoes
		includeOnePieces = stylePreferences.IncludeOnePieces
	}

	expandCtx, cancel := context.WithTimeout(ctx, expandAnswersTimeout)
	llmExpandedAnswers, err := llm.ExpandAnswers(expandCtx, s.llm, answers, formatStylePreferences(stylePreferences), includeOnePieces)
	cancel()
	if err != nil {
		return models.RecommendationResponse{}, fmt.Errorf("expand shopper answers: %w", err)
	}

	expandedAnswers := models.RecommendationExpandedAnswers{
		Slots: models.RecommendationExpandedSlots{
			Top:       llmExpandedAnswers.Slots.Top,
			Bottom:    llmExpandedAnswers.Slots.Bottom,
			OnePiece:  llmExpandedAnswers.Slots.OnePiece,
			Accessory: llmExpandedAnswers.Slots.Accessory,
			Shoe:      llmExpandedAnswers.Slots.Shoe,
		},
		ExcludeTags: llmExpandedAnswers.ExcludeTags,
		NiceTags:    llmExpandedAnswers.NiceTags,
	}
	var topExcludeSecondaryTypes []models.TopSecondaryType
	if included.jacket != nil {
		// the searched top goes under the included jacket
		topExcludeSecondaryTypes = models.JacketSecondaryTypes
	}
	var tops, bottoms, onePieces, accessories, shoes []repository.ScoredProduct
	slots := []slotSearch{
		{name: models.SlotTop, phrase: expandedAnswers.Slots.Top, typePicks: necklinePicks, excludeSecondaryTypes: topExcludeSecondaryTypes, products: &tops},
		{name: models.SlotBottom, phrase: expandedAnswers.Slots.Bottom, typePicks: bottomPicks, products: &bottoms},
		{name: models.SlotAccessory, phrase: expandedAnswers.Slots.Accessory, products: &accessories},
		{name: models.SlotShoe, phrase: expandedAnswers.Slots.Shoe, typePicks: shoePicks, products: &shoes},
		{name: models.SlotOnePiece, phrase: expandedAnswers.Slots.OnePiece, products: &onePieces},
	}
	if !includeOnePieces {
		slots = slices.DeleteFunc(slots, func(slot slotSearch) bool { return slot.name == models.SlotOnePiece })
	}
	slots = slices.DeleteFunc(slots, func(slot slotSearch) bool { return included.skipsSearch(slot.name) })

	searchParams := make([]repository.FindSimilarParams, len(slots))
	group, groupCtx := errgroup.WithContext(ctx)
	for i, slot := range slots {
		group.Go(func() error {
			params, products, err := s.searchSlot(groupCtx, slot, expandedAnswers.ExcludeTags, expandedAnswers.NiceTags)
			if err != nil {
				return err
			}
			searchParams[i] = params
			*slot.products = products
			return nil
		})
	}
	if err := group.Wait(); err != nil {
		return models.RecommendationResponse{}, err
	}
	paramsBySlot := make(map[models.ProductSlot]repository.FindSimilarParams, len(slots))
	for i, slot := range slots {
		paramsBySlot[slot.name] = searchParams[i]
	}

	outfitCount := max(len(tops), len(bottoms), len(onePieces), len(accessories), len(shoes))
	if hasIncluded {
		// the included products make one outfit even when every slot went unsearched or matched nothing
		outfitCount = max(outfitCount, 1)
	}
	// non-nil, since a null list would break the response schema
	outfits := make([]models.RecommendedOutfit, 0, outfitCount)
	rankedBySlot := map[models.ProductSlot][]repository.ScoredProduct{
		models.SlotTop:       tops,
		models.SlotBottom:    bottoms,
		models.SlotOnePiece:  onePieces,
		models.SlotAccessory: accessories,
		models.SlotShoe:      shoes,
	}
	// included products are store pieces, so no outfit with them needs one swapped in from a fallback search
	var fallbackBySlot map[models.ProductSlot][]repository.ScoredProduct
	if !hasIncluded {
		fallbackBySlot, err = s.findBestBirdieAndClaireProducts(ctx, rankedBySlot, paramsBySlot)
		if err != nil {
			return models.RecommendationResponse{}, err
		}
	}
	for rank := range outfitCount {
		outfit := outfitAt(rank, included, rankedBySlot, s.onePieceBias)
		swapInBirdieAndClairePiece(&outfit, rank, rankedBySlot, fallbackBySlot)
		outfits = append(outfits, outfit)
	}
	return models.RecommendationResponse{ExpandedAnswers: expandedAnswers, Outfits: outfits}, nil
}

// outfitAt builds the outfit at rank from every included product and each searched slot's product at that rank.
func outfitAt(rank int, included includedProducts, rankedBySlot map[models.ProductSlot][]repository.ScoredProduct, onePieceBias float64) models.RecommendedOutfit {
	tops, bottoms, onePieces := rankedBySlot[models.SlotTop], rankedBySlot[models.SlotBottom], rankedBySlot[models.SlotOnePiece]
	outfit := models.RecommendedOutfit{
		Jacket:      included.jacket,
		Accessories: outfitAccessories(included.accessories, rankedBySlot[models.SlotAccessory], rank),
		Shoe:        cmp.Or(included.shoe, productAt(rankedBySlot[models.SlotShoe], rank)),
	}
	// an included top or bottom leaves the one-piece slot unsearched, so wearsOnePiece is false for it
	switch {
	case included.onePiece != nil:
		outfit.Kind = models.OutfitOnePiece
		outfit.OnePiece = included.onePiece
		outfit.Top = included.top
	case wearsOnePiece(rank, tops, bottoms, onePieces, onePieceBias):
		outfit.Kind = models.OutfitOnePiece
		outfit.OnePiece = productAt(onePieces, rank)
	default:
		outfit.Kind = models.OutfitSeparates
		outfit.Top = cmp.Or(included.top, productAt(tops, rank))
		outfit.Bottom = cmp.Or(included.bottom, productAt(bottoms, rank))
	}
	return outfit
}

// outfitAccessories returns the included accessories when there are any, and otherwise the accessory matched at rank,
// or an empty list when none was. The list is never nil, since null would break the response schema.
func outfitAccessories(included []models.ProductResponse, matched []repository.ScoredProduct, rank int) []models.ProductResponse {
	if len(included) > 0 {
		return included
	}
	if rank >= len(matched) {
		return []models.ProductResponse{}
	}
	return []models.ProductResponse{matched[rank].Product}
}

func productAt(products []repository.ScoredProduct, rank int) *models.ProductResponse {
	if rank >= len(products) {
		return nil
	}
	return &products[rank].Product
}

// wearsOnePiece reports whether the outfit at rank takes its one-piece instead of its top and bottom. A lone top or
// bottom still counts, scored on its own, so a well-matched top beats a poorly matched dress. The lower score wins once
// onePieceBias is taken off the one-piece's, with a tie broken at random.
func wearsOnePiece(rank int, tops, bottoms, onePieces []repository.ScoredProduct, onePieceBias float64) bool {
	if rank >= len(onePieces) {
		return false
	}
	hasTop, hasBottom := rank < len(tops), rank < len(bottoms)
	var separatesScore float64
	switch {
	case hasTop && hasBottom:
		separatesScore = (tops[rank].Score + bottoms[rank].Score) / 2
	case hasTop:
		separatesScore = tops[rank].Score
	case hasBottom:
		separatesScore = bottoms[rank].Score
	default:
		return true
	}
	onePieceScore := onePieces[rank].Score - onePieceBias
	if onePieceScore == separatesScore {
		return rand.IntN(2) == 0
	}
	return onePieceScore < separatesScore
}

// swapInBirdieAndClairePiece gives an outfit with no Birdie & Claire piece the best Birdie & Claire option of the
// filled slot where that raises the score least, with ties going to the earlier slot in models.ProductSlots. When no
// filled slot's ranked products include one, the options come from fallbackBySlot instead, and the outfit is left alone
// if that has none for its filled slots either. The outfit keeps its shape, and the option may already be in another
// outfit.
func swapInBirdieAndClairePiece(outfit *models.RecommendedOutfit, rank int, rankedBySlot, fallbackBySlot map[models.ProductSlot][]repository.ScoredProduct) {
	if wearsBirdieAndClairePiece(*outfit) {
		return
	}
	// included products are store pieces, so every piece here came from a search, with at most one accessory
	pieces := map[models.ProductSlot]*models.ProductResponse{
		models.SlotTop:      outfit.Top,
		models.SlotBottom:   outfit.Bottom,
		models.SlotOnePiece: outfit.OnePiece,
		models.SlotShoe:     outfit.Shoe,
	}
	if len(outfit.Accessories) > 0 {
		pieces[models.SlotAccessory] = &outfit.Accessories[0]
	}
	var filledSlots []models.ProductSlot
	for _, slot := range models.ProductSlots {
		if pieces[slot] != nil {
			filledSlots = append(filledSlots, slot)
		}
	}

	options := birdieAndClaireOptions(filledSlots, rankedBySlot)
	if len(options) == 0 {
		options = birdieAndClaireOptions(filledSlots, fallbackBySlot)
	}

	var swapSlot models.ProductSlot
	var swapIn *models.ProductResponse
	var smallestGap float64
	for _, slot := range filledSlots {
		option, ok := options[slot]
		if !ok {
			continue
		}
		gap := option.Score - rankedBySlot[slot][rank].Score
		if swapIn == nil || gap < smallestGap {
			swapSlot, swapIn, smallestGap = slot, &option.Product, gap
		}
	}
	if swapIn == nil {
		return
	}
	switch swapSlot {
	case models.SlotTop:
		outfit.Top = swapIn
	case models.SlotBottom:
		outfit.Bottom = swapIn
	case models.SlotOnePiece:
		outfit.OnePiece = swapIn
	case models.SlotShoe:
		outfit.Shoe = swapIn
	case models.SlotAccessory:
		outfit.Accessories = []models.ProductResponse{*swapIn}
	}
}

// wearsBirdieAndClairePiece reports whether any of the outfit's pieces, its jacket and every accessory included, is
// sold in the store.
func wearsBirdieAndClairePiece(outfit models.RecommendedOutfit) bool {
	pieces := []*models.ProductResponse{outfit.Jacket, outfit.Top, outfit.Bottom, outfit.OnePiece, outfit.Shoe}
	for i := range outfit.Accessories {
		pieces = append(pieces, &outfit.Accessories[i])
	}
	return slices.ContainsFunc(pieces, func(piece *models.ProductResponse) bool {
		return piece != nil && piece.Source == models.SourceBirdieAndClaire
	})
}

// birdieAndClaireOptions maps each of slots to its best Birdie & Claire product in productsBySlot, leaving out a slot
// that has none.
func birdieAndClaireOptions(slots []models.ProductSlot, productsBySlot map[models.ProductSlot][]repository.ScoredProduct) map[models.ProductSlot]repository.ScoredProduct {
	options := make(map[models.ProductSlot]repository.ScoredProduct, len(slots))
	for _, slot := range slots {
		if option, ok := bestBirdieAndClaireProduct(productsBySlot[slot]); ok {
			options[slot] = option
		}
	}
	return options
}

func bestBirdieAndClaireProduct(ranked []repository.ScoredProduct) (repository.ScoredProduct, bool) {
	option := slices.IndexFunc(ranked, func(scored repository.ScoredProduct) bool {
		return scored.Product.Source == models.SourceBirdieAndClaire
	})
	if option < 0 {
		return repository.ScoredProduct{}, false
	}
	return ranked[option], true
}

// findBestBirdieAndClaireProducts reruns the search of each slot that found products but no Birdie & Claire one, for
// Birdie & Claire products only, and returns the best one per slot. A slot it finds none for is left out.
func (s *recommendationService) findBestBirdieAndClaireProducts(ctx context.Context, rankedBySlot map[models.ProductSlot][]repository.ScoredProduct,
	paramsBySlot map[models.ProductSlot]repository.FindSimilarParams,
) (map[models.ProductSlot][]repository.ScoredProduct, error) {
	birdieAndClaire := models.SourceBirdieAndClaire
	bestBySlot := make(map[models.ProductSlot][]repository.ScoredProduct, len(paramsBySlot))
	for slot, params := range paramsBySlot {
		ranked := rankedBySlot[slot]
		if _, ok := bestBirdieAndClaireProduct(ranked); ok || len(ranked) == 0 {
			continue
		}
		params.Source = &birdieAndClaire
		params.Limit = 1
		best, err := s.repo.Product.FindSimilar(ctx, params)
		if err != nil {
			return nil, err
		}
		bestBySlot[slot] = best
	}
	return bestBySlot, nil
}

// searchSlot returns the slot's best products and the params that found them.
func (s *recommendationService) searchSlot(ctx context.Context, slot slotSearch, excludeTags, niceTags []string) (repository.FindSimilarParams, []repository.ScoredProduct, error) {
	embedding, err := s.embedder.EmbedText(ctx, slot.phrase)
	// a rejected phrase is the model's, not the shopper's, and Modal's detail can quote it
	if errors.Is(err, errs.ErrInvalidInput) {
		return repository.FindSimilarParams{}, nil, fmt.Errorf("embed %s phrase: embedder rejected it", slot.name)
	}
	if err != nil {
		return repository.FindSimilarParams{}, nil, fmt.Errorf("embed %s phrase: %w", slot.name, err)
	}
	params := repository.FindSimilarParams{
		Embedding:   embedding,
		Slot:        slot.name,
		ExcludeTags: excludeTags,
		NiceTags:    niceTags,
		TypePicks:   slot.typePicks,
		SecondaryTypeFilter: models.SecondaryTypeFilter{
			ExcludeSecondaryTypes: slot.excludeSecondaryTypes,
		},
		Limit: productsPerSlot,
	}
	products, err := s.repo.Product.FindSimilar(ctx, params)
	return params, products, err
}

// formatStylePreferences returns the bottoms, shoes and style picks as one line, such as
// "bottoms: skirt; shoes: flats; style: chic_avant_garde", or "" when there are none. Picks follow the models lists'
// order, so the same picks always produce the same prompt text whatever order they were saved in.
func formatStylePreferences(preferences *models.StylePreferences) string {
	if preferences == nil {
		return ""
	}
	var fields []string
	if bottoms := orderPicks(preferences.Bottoms, models.BottomTypes); len(bottoms) > 0 {
		fields = append(fields, "bottoms: "+strings.Join(bottoms, ", "))
	}
	if shoes := orderPicks(preferences.Shoes, models.ShoeTypes); len(shoes) > 0 {
		fields = append(fields, "shoes: "+strings.Join(shoes, ", "))
	}
	if styles := orderPicks(preferences.Style, models.Styles); len(styles) > 0 {
		fields = append(fields, "style: "+strings.Join(styles, ", "))
	}
	return strings.Join(fields, "; ")
}

// orderPicks drops any pick that order doesn't list
func orderPicks(picks, order []string) []string {
	var ordered []string
	for _, value := range order {
		if slices.Contains(picks, value) {
			ordered = append(ordered, value)
		}
	}
	return ordered
}
