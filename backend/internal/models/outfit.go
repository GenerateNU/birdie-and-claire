package models

import (
	"time"

	"birdie-and-claire/internal/utils/pagination"

	"github.com/google/uuid"
)

type ListOutfitsResponse struct {
	pagination.Page[OutfitResponse]
	Total int `json:"total" doc:"How many outfits the user has saved, counting every page"`
}

type Outfit struct {
	ID          uuid.UUID  `json:"id"`
	UserID      uuid.UUID  `json:"user_id"`
	Name        string     `json:"name"`
	Description string     `json:"description" doc:"Empty when the outfit has no description"`
	Tags        []string   `json:"tags" nullable:"false" doc:"Free-text labels such as weather or occasion"`
	SharedAt    *time.Time `json:"shared_at" doc:"When the outfit was shared by link, or null while it is private"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

type OutfitResponse struct {
	Outfit
	Products []ProductResponse `json:"products" nullable:"false"`
}

// OutfitDetailProductResponse is an outfit's product with what the detail screen needs to offer it for sale.
type OutfitDetailProductResponse struct {
	ProductResponse
	Owned   bool   `json:"owned" doc:"Whether the signed-in user owns the product"`
	CartURL string `json:"cart_url,omitempty" doc:"Shopify cart link adding this product, left out when it cannot be bought"`
}

// OutfitDetailResponse is an outfit as its detail screen shows it, with cart links for the pieces that can be bought.
type OutfitDetailResponse struct {
	Outfit
	Products        []OutfitDetailProductResponse `json:"products" nullable:"false"`
	AddAllToCartURL string                        `json:"add_all_to_cart_url,omitempty" doc:"Shopify cart link adding every buyable product, left out when none can be bought"`
}

// SharedOutfitProductResponse is a shared outfit's product with its cart link. It says nothing about ownership, since
// the viewer may not be signed in.
type SharedOutfitProductResponse struct {
	ProductResponse
	CartURL string `json:"cart_url,omitempty" doc:"Shopify cart link adding this product, left out when it cannot be bought"`
}

// SharedOutfitResponse is what anyone with a share link sees: the owner's ID and
// name so the page can credit them, but no timestamps.
type SharedOutfitResponse struct {
	ID              uuid.UUID                     `json:"id"`
	Name            string                        `json:"name"`
	Description     string                        `json:"description"`
	Tags            []string                      `json:"tags" nullable:"false"`
	OwnerID         uuid.UUID                     `json:"owner_id"`
	OwnerName       string                        `json:"owner_name"`
	Products        []SharedOutfitProductResponse `json:"products" nullable:"false"`
	AddAllToCartURL string                        `json:"add_all_to_cart_url,omitempty" doc:"Shopify cart link adding every buyable product, left out when none can be bought"`
}

type ShareOutfitResponse struct {
	URL string `json:"url" doc:"Path of the outfit's public page, relative to the frontend origin; stays the same across re-shares"`
}

// OutfitSuggestionsResponse answers either kind of suggestion request, closest first. The field for the kind not asked
// for is empty.
type OutfitSuggestionsResponse struct {
	Suggestions     map[uuid.UUID][]ProductResponse `json:"suggestions" nullable:"false" doc:"For product_id: each requested product ID mapped to the products like it"`
	SlotSuggestions []ProductResponse               `json:"slot_suggestions" nullable:"false" doc:"For slot: the slot's products closest to the saved outfit's products"`
}

// SuggestForSlotParams is what a slot suggestion request asks for: the slot to fill, an optional filter on secondary
// type (for example only jackets, or tops without jackets), and the most suggestions to return.
type SuggestForSlotParams struct {
	Slot ProductSlot
	SecondaryTypeFilter
	Limit int
}

type CreateOutfitParams struct {
	Name        string
	Description string
	Tags        []string
	ProductIDs  []uuid.UUID
}

// UpdateOutfitParams leaves an empty Name or ProductIDs unchanged. A nil Description or Tags is
// unchanged too, while an empty one clears it. ProductIDs, when set, replaces the whole product set.
type UpdateOutfitParams struct {
	Name        string
	Description *string
	Tags        []string
	ProductIDs  []uuid.UUID
}
