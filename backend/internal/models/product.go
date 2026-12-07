package models

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"slices"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
)

// ProductSlot is the part of an outfit a product fills, one of the product_slot enum's values.
type ProductSlot string

const (
	SlotTop       ProductSlot = "top"
	SlotBottom    ProductSlot = "bottom"
	SlotAccessory ProductSlot = "accessory"
	SlotShoe      ProductSlot = "shoe"
	// SlotOnePiece is a dress or jumpsuit, which takes the place of a top and a bottom.
	SlotOnePiece ProductSlot = "one_piece"
)

// ProductSlots is every product_slot enum value, in the enum's head-to-toe order.
var ProductSlots = []ProductSlot{SlotTop, SlotOnePiece, SlotBottom, SlotShoe, SlotAccessory}

// Schema gives every slot field and query param in the spec the ProductSlots enum, so none repeats the list in a tag.
func (ProductSlot) Schema(huma.Registry) *huma.Schema {
	return &huma.Schema{Type: huma.TypeString, Enum: enumValues(ProductSlots)}
}

// ProductSource is where a product comes from, one of the product_source enum's values.
type ProductSource string

const (
	SourceBirdieAndClaire ProductSource = "birdie_and_claire"
	// SourceDemo is the seeded catalog, kept as filler until basics replace it.
	SourceDemo ProductSource = "demo"
	// SourceBasic is a plain staple the store does not sell, such as jeans or sneakers. It has no Shopify ID or handle.
	SourceBasic ProductSource = "basic"
)

// ProductCategory is a group of pieces the My Pieces filter offers, matching an Add Items tab. The SQL rule for each
// one is in the owned products repository's ListOwnedProducts.
type ProductCategory string

const (
	CategoryTops        ProductCategory = "tops"
	CategorySweaters    ProductCategory = "sweaters"
	CategoryBottoms     ProductCategory = "bottoms"
	CategoryJumpsuits   ProductCategory = "jumpsuits"
	CategoryAccessories ProductCategory = "accessories"
	CategoryShoes       ProductCategory = "shoes"
)

// ProductCategories is in the Add Items tabs' order.
var ProductCategories = []ProductCategory{CategoryTops, CategorySweaters, CategoryBottoms, CategoryJumpsuits, CategoryAccessories, CategoryShoes}

// Schema registers ProductCategories as a named schema, so the frontend gets a generated ProductCategory type and
// constant, and an unknown value is a 422 before the handler runs.
func (ProductCategory) Schema(r huma.Registry) *huma.Schema {
	r.Map()["ProductCategory"] = &huma.Schema{Type: huma.TypeString, Enum: enumValues(ProductCategories)}
	return &huma.Schema{Ref: "#/components/schemas/ProductCategory"}
}

// ProductTypeFilter is the product type half of an Add Items tab's rule, which the catalog list takes as query params.
// An empty ProductType or ExcludeProductType filters nothing.
type ProductTypeFilter struct {
	ProductType        string `query:"product_type" doc:"Only products of this product type. For Sweaters, a product with no type labeled sweater, cardigan or poncho also counts."`
	ExcludeProductType string `query:"exclude_product_type" doc:"Leave out products of this product type. Products with no type stay in, except that for Sweaters a product with no type labeled sweater, cardigan or poncho is left out too."`
}

// Product represents a row from the products table, without its embedding.
type Product struct {
	ID            uuid.UUID             `json:"id"`
	ShopifyID     *int64                `json:"shopify_id" doc:"null for a product the store does not sell"`
	Handle        *string               `json:"handle" doc:"null for a product the store does not sell"`
	Title         string                `json:"title"`
	ProductType   *string               `json:"product_type"`
	Slot          ProductSlot           `json:"slot"`
	Source        ProductSource         `json:"source" enum:"birdie_and_claire,demo,basic" doc:"birdie_and_claire for a product sold in the store, demo for seeded filler and basic for a staple, neither of which is for sale"`
	Tags          []string              `json:"tags" nullable:"false"`
	SecondaryType *ProductSecondaryType `json:"secondary_type" doc:"What kind of top, one-piece or accessory the product is, labeled by the catalog sync. Null for a plain top other than a tank, a regular dress or jumpsuit, every bottom and shoe, and a product not labeled yet"`
	CreatedAt     time.Time             `json:"created_at"`
	UpdatedAt     time.Time             `json:"updated_at"`
}

// ProductResponse is a product with its first image, so a client can draw it without fetching its images.
type ProductResponse struct {
	Product
	ImageURL *string `json:"image_url" doc:"URL of the product's lowest-position image, or null when it has none"`
}

// ProductAttributes are what the catalog sync's LLM read off a product's photo and store data. Every value comes from
// the fixed lists below, so a shopper's saved pick compares against it directly.
type ProductAttributes struct {
	ProductTarget string `json:"product_target"`
	// Each type is set only on a product in the slot it describes, and nil on every other product.
	NecklineType *string     `json:"neckline_type"`
	BottomType   *string     `json:"bottom_type"`
	ShoeType     *string     `json:"shoe_type"`
	Tags         ProductTags `json:"tags"`
}

// ProductTags groups a product's fixed-list labels. A recommendation's nice tags match every list, and its exclude
// tags every list but Colors, since a product is sold in every color it lists.
type ProductTags struct {
	Colors    []string `json:"colors"`
	Formality []string `json:"formality"`
	Occasions []string `json:"occasions"`
	Season    []string `json:"season"`
	Pattern   []string `json:"pattern"`
	Fabric    []string `json:"fabric"`
	Fit       []string `json:"fit"`
}

// The lists come from docs/Style_Preferences_Design.md. The type lists are also StylePreferences' allowed values, so a
// saved pick compares against a label directly.
var (
	ProductTargets   = []string{"women", "men", "girls", "boys", "unisex"}
	NecklineTypes    = []string{"high", "modest", "low"}
	BottomTypes      = []string{"pants", "skirt", "shorts"}
	ShoeTypes        = []string{"sneakers", "boots", "sandals", "heels", "flats"}
	ProductTagValues = ProductTags{
		Colors: []string{"black", "white", "grey", "charcoal", "navy", "blue", "green", "olive", "red", "pink", "purple",
			"orange", "yellow", "brown", "beige", "camel", "cream", "gold", "silver", "bronze", "multi"},
		Formality: []string{"casual", "smart_casual", "semi_formal", "formal"},
		Occasions: []string{"everyday", "work", "party", "date_night", "wedding_guest", "brunch", "beach", "travel",
			"workout", "lounge", "funeral"},
		Season:  []string{"spring", "summer", "fall", "winter"},
		Pattern: []string{"solid", "printed", "floral", "striped", "checked", "graphic", "embroidered"},
		Fabric:  []string{"cotton", "linen", "silk", "wool", "denim", "leather", "synthetic", "knit", "metal", "chiffon"},
		Fit:     []string{"slim", "regular", "relaxed", "oversized"},
	}
)

// A product's secondary type comes from its own slot's list. A plain top, a regular dress or jumpsuit, and every
// bottom and shoe have none. A tank is a plain top too, typed only so the outfit canvas can draw it narrower. Socks and tights are left off the accessory list because no slot rule in the catalog sync
// maps their Shopify categories to accessories.
var (
	TopSecondaryTypes       = []string{"cardigan", "sweater", "vest", "blazer", "jacket", "coat", "poncho", "tank"}
	OnePieceSecondaryTypes  = []string{"pinafore", "slip_dress", "overalls"}
	AccessorySecondaryTypes = []string{"hat", "scarf", "gloves", "belt", "bag", "necklace", "earrings", "bracelet", "ring",
		"watch", "sunglasses"}
)

// TopSecondaryType is one of TopSecondaryTypes, as a query param that filters a top slot's products.
type TopSecondaryType string

// JacketSecondaryTypes are the tops worn as outerwear, which an outfit can hold on top of another top. The frontend's
// JACKET_TYPES in outfit-items.ts lists the same types.
var JacketSecondaryTypes = []TopSecondaryType{"blazer", "jacket", "coat", "poncho"}

// OverlayOnePieceSecondaryTypes are the one-pieces worn over a plain top. The frontend's OVERLAY_DRESS_TYPES in
// outfit-items.ts lists the same types.
var OverlayOnePieceSecondaryTypes = []ProductSecondaryType{"pinafore", "slip_dress", "overalls"}

// Schema gives the param the TopSecondaryTypes enum, so an unknown value is a 422 before the handler runs.
func (TopSecondaryType) Schema(huma.Registry) *huma.Schema {
	return &huma.Schema{Type: huma.TypeString, Enum: enumValues(TopSecondaryTypes)}
}

// ProductSecondaryType is one of the values SecondaryTypesForSlot returns. products.secondary_type holds one of three
// states: NULL when the product is not labeled yet or its slot changed since the last label, an empty string when it
// was labeled and has no secondary type, or the type. The API returns both NULL and the empty string as null.
type ProductSecondaryType string

// Schema lists every slot's secondary types and null. An enum tag cannot put null in the list, so a client generated
// from it would treat the field as never null.
func (ProductSecondaryType) Schema(huma.Registry) *huma.Schema {
	values := slices.Concat(TopSecondaryTypes, OnePieceSecondaryTypes, AccessorySecondaryTypes)
	return &huma.Schema{Type: huma.TypeString, Nullable: true, Enum: append(enumValues(values), nil)}
}

// SecondaryTypesForSlot returns the secondary types a product in slot can have, nil for a slot that has none.
func SecondaryTypesForSlot(slot ProductSlot) []string {
	switch slot {
	case SlotTop:
		return TopSecondaryTypes
	case SlotOnePiece:
		return OnePieceSecondaryTypes
	case SlotAccessory:
		return AccessorySecondaryTypes
	}
	return nil
}

func (a ProductAttributes) Value() (driver.Value, error) {
	encoded, err := json.Marshal(a)
	if err != nil {
		return nil, fmt.Errorf("encode product attributes: %w", err)
	}
	return string(encoded), nil
}

// database/sql handles a NULL column itself and never calls Scan with nil.
func (a *ProductAttributes) Scan(src any) error {
	raw, ok := src.([]byte)
	if !ok {
		return fmt.Errorf("scan product attributes: unexpected type %T", src)
	}
	return json.Unmarshal(raw, a)
}

// Basic is one entry of data/basics.json: a staple the loader adds as a product with source basic. Its attributes are
// written by hand, so nothing calls an LLM to load it.
type Basic struct {
	ID          uuid.UUID     `json:"id"`
	Name        string        `json:"name"`
	ProductType string        `json:"product_type"`
	Slot        ProductSlot   `json:"slot"`
	Source      ProductSource `json:"source"`
	// ImageFile is the transparent PNG's name inside the images folder.
	ImageFile string `json:"image_file"`
	// SourceURL is the stock photo page the PNG was cut from, or generated:<tool> for an image a model made.
	SourceURL string `json:"source_url"`
	// SecondaryType is one of SecondaryTypesForSlot(Slot), or "" for a basic labeled with none. Left out, it stores
	// NULL, which the app reads as not labeled yet.
	SecondaryType *string `json:"secondary_type"`
	ProductAttributes
}

// ProductPurchaseInfo is what an outfit's detail needs to decide whether a product can be bought.
type ProductPurchaseInfo struct {
	Owned bool
	// Active is false for a product the catalog sync has deactivated.
	Active bool
	// VariantShopifyID is the available variant with the lowest position, nil when none is available.
	VariantShopifyID *int64
}
