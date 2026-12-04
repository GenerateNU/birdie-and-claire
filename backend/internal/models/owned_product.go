package models

import (
	"strings"

	"time"

	"birdie-and-claire/internal/utils/pagination"
)

// OwnedProductResponse is a product the user owns, with when they added it.
type OwnedProductResponse struct {
	ProductResponse
	AddedAt time.Time `json:"added_at" doc:"When the user added the product to the pieces they own"`
}

// ProductTypeFilter is the product type half of an Add Items tab's rule. The catalog and pieces lists both take it as
// query params, so a tab means the same on each. An empty ProductType or ExcludeProductType filters nothing.
type ProductTypeFilter struct {
	ProductType        string `query:"product_type" doc:"Only products of this product type. For Sweaters, a product with no type labeled sweater, cardigan or poncho also counts."`
	ExcludeProductType string `query:"exclude_product_type" doc:"Leave out products of this product type. Products with no type stay in, except that for Sweaters a product with no type labeled sweater, cardigan or poncho is left out too."`
}

// SecondaryTypeFilter splits the top slot into the editor's Jacket and Top cards; an empty list filters nothing.
type SecondaryTypeFilter struct {
	SecondaryTypes        []TopSecondaryType `query:"secondary_type,explode" nullable:"false" doc:"Only products with one of these secondary types; repeat the parameter for more than one. Applies to the top slot only; any other slot returns 422."`
	ExcludeSecondaryTypes []TopSecondaryType `query:"exclude_secondary_type,explode" nullable:"false" doc:"Leave out products with any of these secondary types; repeat the parameter for more than one. Products with no secondary type, or not labeled yet, stay in. Applies to the top slot only; any other slot returns 422."`
}

// HasSecondaryTypes reports whether either list is set, so the filter leaves some products out.
func (f SecondaryTypeFilter) HasSecondaryTypes() bool {
	return len(f.SecondaryTypes) > 0 || len(f.ExcludeSecondaryTypes) > 0
}

// OwnedProductFilter picks the owned products a pieces list returns. Unlike a catalog list, no Slots means every slot.
type OwnedProductFilter struct {
	Slots []ProductSlot
	ProductTypeFilter
}

// BirdieAndClaireProductResponse is a store product in the Add Items catalog, with whether the user owns it.
type BirdieAndClaireProductResponse struct {
	ProductResponse
	Owned bool `json:"owned" doc:"Whether the authenticated user already owns the product"`
}

// BirdieAndClaireProductFilter picks the store products a catalog list returns.
type BirdieAndClaireProductFilter struct {
	Slots []ProductSlot
	ProductTypeFilter
	SecondaryTypeFilter
	OwnedOnly bool
	// SearchWords keeps only the products where every word, ignoring case, starts a word in the title, product type,
	// secondary type or Shopify tags. The words may match different fields. None keeps every product.
	SearchWords []string
}

// searchWordBreaks are what SplitSearchWords splits on besides whitespace. The catalog's text match turns the same
// characters into spaces, so "slip_dress" and "mock-neck" hold the words "dress" and "neck".
var searchWordBreaks = strings.NewReplacer("_", " ", "-", " ")

// SplitSearchWords splits a search into the words BirdieAndClaireProductFilter.SearchWords matches, nil for a blank one.
func SplitSearchWords(search string) []string {
	return strings.Fields(searchWordBreaks.Replace(search))
}

// BirdieAndClaireProductPage is one page of a catalog list, with how many products the whole list holds.
type BirdieAndClaireProductPage struct {
	pagination.Page[BirdieAndClaireProductResponse]
	Total   int  `json:"total" doc:"How many products match the filter, across every page. With similar, how many items there are"`
	Similar bool `json:"similar" doc:"True when no product matched every word of q, so the items are instead the filter's products most similar to q in meaning, closest first, on one page with no next page"`
}
