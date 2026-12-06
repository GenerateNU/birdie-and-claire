package services

import (
	"context"
	"fmt"
	"slices"

	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/models"

	"github.com/google/uuid"
)

// the frontend's maxIncludedAccessories in included-products.ts is the same cap
const maxIncludedAccessories = 2

// includedProducts are the store products a shopper picked to include, sorted onto outfit cards. A card is what the
// frontend's OUTFIT_CARDS calls one: a slot, except that a jacket is a top with a jacket type and gets its own card.
// Every outfit wears all of them.
type includedProducts struct {
	jacket, top, bottom, onePiece, shoe *models.ProductResponse
	accessories                         []models.ProductResponse
}

// findIncludedProducts looks up productIDs and sorts them onto their cards. A product that isn't an active store
// product, two products for one card, or products that can't be worn together are ErrInvalidInput.
func (s *recommendationService) findIncludedProducts(ctx context.Context, productIDs []uuid.UUID) (includedProducts, error) {
	if len(productIDs) == 0 {
		return includedProducts{}, nil
	}
	products, err := s.repo.Product.FindActiveBirdieAndClaireProducts(ctx, productIDs)
	if err != nil {
		return includedProducts{}, err
	}
	if len(products) != len(productIDs) {
		return includedProducts{}, fmt.Errorf("include %d products that aren't active store products: %w",
			len(productIDs)-len(products), errs.ErrInvalidInput)
	}

	var included includedProducts
	for i := range products {
		product := &products[i]
		var card **models.ProductResponse
		switch product.Slot {
		case models.SlotTop:
			card = &included.top
			if isJacket(product) {
				card = &included.jacket
			}
		case models.SlotBottom:
			card = &included.bottom
		case models.SlotOnePiece:
			card = &included.onePiece
		case models.SlotShoe:
			card = &included.shoe
		case models.SlotAccessory:
			if len(included.accessories) == maxIncludedAccessories {
				return includedProducts{}, fmt.Errorf("include more than %d accessories: %w", maxIncludedAccessories, errs.ErrInvalidInput)
			}
			included.accessories = append(included.accessories, *product)
			continue
		default:
			return includedProducts{}, fmt.Errorf("include product %s: unknown slot %q", product.ID, product.Slot)
		}
		if *card != nil {
			return includedProducts{}, fmt.Errorf("include products %s and %s for one card: %w", (*card).ID, product.ID, errs.ErrInvalidInput)
		}
		*card = product
	}

	// mirrors clashesWithOnePiece in the frontend's outfit-items.ts
	if included.onePiece != nil && included.bottom != nil {
		return includedProducts{}, fmt.Errorf("include one-piece %s with bottom %s: %w", included.onePiece.ID, included.bottom.ID, errs.ErrInvalidInput)
	}
	if included.onePiece != nil && !isOverlayOnePiece(included.onePiece) && included.top != nil && isPlainTop(included.top) {
		return includedProducts{}, fmt.Errorf("include one-piece %s with plain top %s: %w", included.onePiece.ID, included.top.ID, errs.ErrInvalidInput)
	}
	return included, nil
}

// isPlainTop mirrors isPlainTop in the frontend's outfit-items.ts.
func isPlainTop(product *models.ProductResponse) bool {
	return product.SecondaryType == nil || *product.SecondaryType == "tank"
}

func isJacket(product *models.ProductResponse) bool {
	return product.SecondaryType != nil && slices.Contains(models.JacketSecondaryTypes, models.TopSecondaryType(*product.SecondaryType))
}

func isOverlayOnePiece(product *models.ProductResponse) bool {
	return product.SecondaryType != nil && slices.Contains(models.OverlayOnePieceSecondaryTypes, *product.SecondaryType)
}

// skipsSearch reports whether the included products leave nothing for a search of slot to add. An included one-piece
// takes the place of the top and bottom, and an included top or bottom rules out a one-piece.
func (included includedProducts) skipsSearch(slot models.ProductSlot) bool {
	switch slot {
	case models.SlotTop:
		return included.top != nil || included.onePiece != nil
	case models.SlotBottom:
		return included.bottom != nil || included.onePiece != nil
	case models.SlotOnePiece:
		return included.onePiece != nil || included.top != nil || included.bottom != nil
	case models.SlotShoe:
		return included.shoe != nil
	case models.SlotAccessory:
		return len(included.accessories) > 0
	}
	return false
}
