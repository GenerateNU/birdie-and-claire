package tests

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"net/http"
	"slices"
	"strings"
	"testing"

	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/llm/llmtest"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/services"

	"github.com/google/uuid"
)

// storeProduct is an active Birdie & Claire product, with no secondary type when secondaryType is "".
func storeProduct(title string, slot models.ProductSlot, secondaryType string) models.ProductResponse {
	product := models.ProductResponse{Product: models.Product{ID: uuid.New(), Title: title, Slot: slot,
		Source: models.SourceBirdieAndClaire, Tags: []string{}}}
	if secondaryType != "" {
		labeled := models.ProductSecondaryType(secondaryType)
		product.SecondaryType = &labeled
	}
	return product
}

func includeRequest(products ...models.ProductResponse) models.RecommendationRequest {
	request := summerWedding
	for _, product := range products {
		request.IncludeProductIDs = append(request.IncludeProductIDs, product.ID)
	}
	return request
}

// includedOutfitTitles writes the jacket, top, bottom, one-piece and shoe titles, "" for one the outfit leaves out,
// then each accessory's title.
func includedOutfitTitles(outfit models.RecommendedOutfit) []string {
	var titles []string
	for _, product := range []*models.ProductResponse{outfit.Jacket, outfit.Top, outfit.Bottom, outfit.OnePiece, outfit.Shoe} {
		if product == nil {
			titles = append(titles, "")
			continue
		}
		titles = append(titles, product.Title)
	}
	for _, accessory := range outfit.Accessories {
		titles = append(titles, accessory.Title)
	}
	return titles
}

func searchedSlots(products *fakeProducts) []models.ProductSlot {
	return slices.Sorted(maps.Keys(products.callsBySlot()))
}

func TestRecommendWearsTheIncludedProductsInEveryOutfit(t *testing.T) {
	top, shoe := storeProduct("linen top", models.SlotTop, ""), storeProduct("tan loafers", models.SlotShoe, "")
	products := &fakeProducts{active: []models.ProductResponse{top, shoe}}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), includeRequest(top, shoe))
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if got := searchedSlots(products); !slices.Equal(got, []models.ProductSlot{models.SlotAccessory, models.SlotBottom}) {
		t.Errorf("searched %v, want only the accessory and bottom", got)
	}
	if len(response.Outfits) != productsPerSlot {
		t.Fatalf("got %d outfits, want %d", len(response.Outfits), productsPerSlot)
	}
	for i, outfit := range response.Outfits {
		rank := i + 1
		want := []string{"", "linen top", fmt.Sprintf("bottom %d", rank), "", "tan loafers", fmt.Sprintf("accessory %d", rank)}
		if got := includedOutfitTitles(outfit); !slices.Equal(got, want) || outfit.Kind != models.OutfitSeparates {
			t.Errorf("outfit %d = %s %q, want separates %q", i, outfit.Kind, got, want)
		}
	}
}

func TestRecommendWearsAnIncludedOnePieceOverItsIncludedTop(t *testing.T) {
	pinafore, tee := storeProduct("denim pinafore", models.SlotOnePiece, "pinafore"), storeProduct("striped tee", models.SlotTop, "")
	products := &fakeProducts{active: []models.ProductResponse{pinafore, tee}}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), includeRequest(pinafore, tee))
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if got := searchedSlots(products); !slices.Equal(got, []models.ProductSlot{models.SlotAccessory, models.SlotShoe}) {
		t.Errorf("searched %v, want only the accessory and shoe", got)
	}
	for i, outfit := range response.Outfits {
		rank := i + 1
		want := []string{"", "striped tee", "", "denim pinafore", fmt.Sprintf("shoe %d", rank), fmt.Sprintf("accessory %d", rank)}
		if got := includedOutfitTitles(outfit); !slices.Equal(got, want) || outfit.Kind != models.OutfitOnePiece {
			t.Errorf("outfit %d = %s %q, want one_piece %q", i, outfit.Kind, got, want)
		}
	}
}

func TestRecommendWearsAnIncludedOnePieceWhenOnePiecesAreLeftOut(t *testing.T) {
	dress := storeProduct("wrap midi dress", models.SlotOnePiece, "")
	products := &fakeProducts{active: []models.ProductResponse{dress}}
	users := &fakeUsers{user: models.User{StylePreferences: &models.StylePreferences{IncludeOnePieces: false}}}
	repo := &repository.Repository{Product: products, User: users}

	response, err := services.NewRecommendationService(repo, &llmtest.Fake{Text: expandedAllSlots}, &fakeEmbedder{}).
		RecommendProducts(context.Background(), includeRequest(dress))
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	for i, outfit := range response.Outfits {
		if outfit.OnePiece == nil || outfit.OnePiece.ID != dress.ID {
			t.Errorf("outfit %d = %q, want the included dress", i, includedOutfitTitles(outfit))
		}
	}
}

func TestRecommendWearsTheIncludedAccessoriesInPlaceOfASearchedOne(t *testing.T) {
	bag, belt := storeProduct("straw bag", models.SlotAccessory, "bag"), storeProduct("woven belt", models.SlotAccessory, "belt")
	products := &fakeProducts{active: []models.ProductResponse{bag, belt}}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), includeRequest(bag, belt))
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if _, searched := products.callsBySlot()[models.SlotAccessory]; searched {
		t.Error("searched accessories, want the included ones only")
	}
	for i, outfit := range response.Outfits {
		rank := i + 1
		want := []string{"", fmt.Sprintf("top %d", rank), fmt.Sprintf("bottom %d", rank), "", fmt.Sprintf("shoe %d", rank), "straw bag", "woven belt"}
		if got := includedOutfitTitles(outfit); !slices.Equal(got, want) {
			t.Errorf("outfit %d = %q, want %q, with the two included accessories in pick order", i, got, want)
		}
	}
}

func TestRecommendSearchesATopToWearUnderAnIncludedJacket(t *testing.T) {
	blazer := storeProduct("linen blazer", models.SlotTop, "blazer")
	basic, birdieAndClaire := models.SourceBasic, models.SourceBirdieAndClaire
	// without an included product, the first outfit would swap in the store shoe at rank 2
	products := &fakeProducts{
		active: []models.ProductResponse{blazer},
		ranks: map[models.ProductSlot][]fakeRank{
			models.SlotShoe: {{basic, 0.1}, {birdieAndClaire, 0.15}, {basic, 0.2}},
		},
	}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), includeRequest(blazer))
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	top, searched := products.callsBySlot()[models.SlotTop]
	if !searched || !slices.Equal(top.excludeSecondaryTypes, models.JacketSecondaryTypes) {
		t.Errorf("top search = %+v, searched %v, want one leaving out every jacket type", top, searched)
	}
	want := []string{"linen blazer", "top 1", "bottom 1", "", "shoe 1", "accessory 1"}
	if got := includedOutfitTitles(response.Outfits[0]); !slices.Equal(got, want) {
		t.Errorf("outfit 0 = %q, want %q", got, want)
	}
}

func TestRecommendLeavesNoTypeOutOfTheTopSearchWithoutAnIncludedJacket(t *testing.T) {
	products := &fakeProducts{}

	if _, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), summerWedding); err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if top := products.callsBySlot()[models.SlotTop]; top.excludeSecondaryTypes != nil {
		t.Errorf("top search left out %v, want no type left out", top.excludeSecondaryTypes)
	}
}

func TestRecommendReturnsOneOutfitWhenIncludedProductsFillEverySlot(t *testing.T) {
	included := []models.ProductResponse{
		storeProduct("linen top", models.SlotTop, ""),
		storeProduct("wide trousers", models.SlotBottom, ""),
		storeProduct("tan loafers", models.SlotShoe, ""),
		storeProduct("straw bag", models.SlotAccessory, "bag"),
	}
	products := &fakeProducts{active: included}
	emb := &fakeEmbedder{}
	model := &llmtest.Fake{Text: expandedAllSlots}
	service := services.NewRecommendationService(&repository.Repository{Product: products, User: &fakeUsers{}}, model, emb)

	response, err := service.RecommendProducts(context.Background(), includeRequest(included...))
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if got := searchedSlots(products); len(got) != 0 || len(emb.phrases) != 0 {
		t.Errorf("searched %v and embedded %q, want nothing searched", got, emb.phrases)
	}
	if got := len(model.Requests()); got != 1 {
		t.Errorf("made %d model requests, want 1", got)
	}
	want := [][]string{{"", "linen top", "wide trousers", "", "tan loafers", "straw bag"}}
	if len(response.Outfits) != len(want) {
		t.Fatalf("got %d outfits, want 1", len(response.Outfits))
	}
	if got := includedOutfitTitles(response.Outfits[0]); !slices.Equal(got, want[0]) {
		t.Errorf("outfit = %q, want %q", got, want[0])
	}
}

func TestRecommendReturnsTheIncludedProductsWhenNothingMatches(t *testing.T) {
	top := storeProduct("linen top", models.SlotTop, "")
	products := &fakeProducts{active: []models.ProductResponse{top}, counts: emptyCatalog}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), includeRequest(top))
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if len(response.Outfits) != 1 {
		t.Fatalf("got %d outfits, want 1", len(response.Outfits))
	}
	outfit := response.Outfits[0]
	if got := includedOutfitTitles(outfit); !slices.Equal(got, []string{"", "linen top", "", "", ""}) || outfit.Accessories == nil {
		t.Errorf("outfit = %q with accessories %#v, want the top alone and an empty, non-nil list", got, outfit.Accessories)
	}
}

func TestRecommendRejectsInvalidIncludedProducts(t *testing.T) {
	tee, sweater := storeProduct("striped tee", models.SlotTop, ""), storeProduct("merino sweater", models.SlotTop, "sweater")
	blazer, coat := storeProduct("linen blazer", models.SlotTop, "blazer"), storeProduct("wool coat", models.SlotTop, "coat")
	tank := storeProduct("ribbed tank", models.SlotTop, "tank")
	skirt := storeProduct("pleated skirt", models.SlotBottom, "")
	dress, pinafore := storeProduct("wrap midi dress", models.SlotOnePiece, ""), storeProduct("denim pinafore", models.SlotOnePiece, "pinafore")
	loafers, sneakers := storeProduct("tan loafers", models.SlotShoe, ""), storeProduct("white sneakers", models.SlotShoe, "")
	bag, belt, hat := storeProduct("straw bag", models.SlotAccessory, "bag"), storeProduct("woven belt", models.SlotAccessory, "belt"),
		storeProduct("sun hat", models.SlotAccessory, "hat")
	inactive := storeProduct("sold out top", models.SlotTop, "")
	active := []models.ProductResponse{tee, sweater, blazer, coat, tank, skirt, dress, pinafore, loafers, sneakers, bag, belt, hat}

	tests := []struct {
		name     string
		included []models.ProductResponse
	}{
		{name: "not an active store product", included: []models.ProductResponse{tee, inactive}},
		{name: "two tops", included: []models.ProductResponse{tee, sweater}},
		{name: "two jackets", included: []models.ProductResponse{blazer, coat}},
		{name: "two one-pieces", included: []models.ProductResponse{dress, pinafore}},
		{name: "two shoes", included: []models.ProductResponse{loafers, sneakers}},
		{name: "three accessories", included: []models.ProductResponse{bag, belt, hat}},
		{name: "one-piece and bottom", included: []models.ProductResponse{pinafore, skirt}},
		{name: "regular dress and plain top", included: []models.ProductResponse{dress, tee}},
		{name: "regular dress and tank", included: []models.ProductResponse{dress, tank}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			model := &llmtest.Fake{Text: expandedAllSlots}
			service := services.NewRecommendationService(&repository.Repository{Product: &fakeProducts{active: active}, User: &fakeUsers{}}, model, &fakeEmbedder{})

			_, err := service.RecommendProducts(context.Background(), includeRequest(tt.included...))
			if !errors.Is(err, errs.ErrInvalidInput) {
				t.Fatalf("err = %v, want ErrInvalidInput", err)
			}
			if got := len(model.Requests()); got != 0 {
				t.Errorf("made %d model requests, want 0", got)
			}
		})
	}
}

func TestRecommendAcceptsIncludedProductsThatCanBeWornTogether(t *testing.T) {
	tee, sweater := storeProduct("striped tee", models.SlotTop, ""), storeProduct("merino sweater", models.SlotTop, "sweater")
	blazer := storeProduct("linen blazer", models.SlotTop, "blazer")
	dress, pinafore := storeProduct("wrap midi dress", models.SlotOnePiece, ""), storeProduct("denim pinafore", models.SlotOnePiece, "pinafore")
	bag, belt := storeProduct("straw bag", models.SlotAccessory, "bag"), storeProduct("woven belt", models.SlotAccessory, "belt")
	loafers := storeProduct("tan loafers", models.SlotShoe, "")
	active := []models.ProductResponse{tee, sweater, blazer, dress, pinafore, bag, belt, loafers}

	tests := []struct {
		name     string
		included []models.ProductResponse
	}{
		{name: "jacket over a top", included: []models.ProductResponse{blazer, tee}},
		{name: "jacket over a dress", included: []models.ProductResponse{blazer, dress}},
		{name: "sweater with a regular dress", included: []models.ProductResponse{sweater, dress}},
		{name: "pinafore over a plain top", included: []models.ProductResponse{pinafore, tee}},
		{name: "six pieces", included: []models.ProductResponse{blazer, tee, pinafore, loafers, bag, belt}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			products := &fakeProducts{active: active}
			if _, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), includeRequest(tt.included...)); err != nil {
				t.Fatalf("Recommend: %v", err)
			}
		})
	}
}

func TestRecommendRouteValidatesTheIncludedProducts(t *testing.T) {
	top := storeProduct("linen top", models.SlotTop, "")
	sevenIDs := make([]any, 7)
	for i := range sevenIDs {
		sevenIDs[i] = uuid.NewString()
	}

	tests := []struct {
		name       string
		included   any
		wantStatus int
	}{
		{name: "none", included: []any{}, wantStatus: http.StatusOK},
		{name: "an active store product", included: []any{top.ID.String()}, wantStatus: http.StatusOK},
		{name: "seven", included: sevenIDs, wantStatus: http.StatusUnprocessableEntity},
		{name: "not a uuid", included: []any{"top"}, wantStatus: http.StatusUnprocessableEntity},
		{name: "one id spelled twice", included: []any{top.ID.String(), strings.ToUpper(top.ID.String())}, wantStatus: http.StatusBadRequest},
		{name: "an unknown product", included: []any{uuid.NewString()}, wantStatus: http.StatusBadRequest},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			model := &llmtest.Fake{Text: expandedAllSlots}
			products := &fakeProducts{active: []models.ProductResponse{top}}
			response := recommendationAPI(t, model, products, &fakeEmbedder{}).
				Post("/api/v1/recommend", map[string]any{"occasion": "Workday", "include_product_ids": tt.included})
			if response.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d: %s", response.Code, tt.wantStatus, response.Body)
			}
			if tt.wantStatus != http.StatusOK && len(model.Requests()) != 0 {
				t.Errorf("made %d model requests for a rejected body, want 0", len(model.Requests()))
			}
		})
	}
}

func TestRecommendRouteReturnsTheIncludedJacketAndAccessories(t *testing.T) {
	blazer, bag := storeProduct("linen blazer", models.SlotTop, "blazer"), storeProduct("straw bag", models.SlotAccessory, "bag")
	products := &fakeProducts{active: []models.ProductResponse{blazer, bag}}

	response := recommendationAPI(t, &llmtest.Fake{Text: expandedAllSlots}, products, &fakeEmbedder{}).Post("/api/v1/recommend", map[string]any{
		"occasion":            "Workday",
		"include_product_ids": []string{blazer.ID.String(), bag.ID.String()},
	})
	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200: %s", response.Code, response.Body)
	}
	var body struct {
		Outfits []struct {
			Jacket      *struct{ Title string }  `json:"jacket"`
			Accessories []struct{ Title string } `json:"accessories"`
		} `json:"outfits"`
	}
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil || len(body.Outfits) == 0 {
		t.Fatalf("body = %s, want outfits", response.Body)
	}
	first := body.Outfits[0]
	if first.Jacket == nil || first.Jacket.Title != "linen blazer" || len(first.Accessories) != 1 || first.Accessories[0].Title != "straw bag" {
		t.Errorf("first outfit = %+v, want the blazer as its jacket and the bag as its only accessory", first)
	}
}
