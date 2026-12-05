package tests

import (
	"context"
	"database/sql"
	"net/http"
	"slices"
	"strings"
	"testing"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/controllers"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/services"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"
	"github.com/google/uuid"
)

func suggestionsProbe(t *testing.T) humatest.TestAPI {
	t.Helper()

	_, api := humatest.New(t)
	huma.Register(api, huma.Operation{
		OperationID: "suggest-outfit-items-probe",
		Method:      http.MethodGet,
		Path:        "/probe/{id}/suggestions",
	}, func(_ context.Context, input *controllers.SuggestOutfitItemsInput) (*struct{ Body int }, error) {
		return &struct{ Body int }{Body: input.Limit}, nil
	})
	return api
}

func TestSuggestOutfitItemsInputBounds(t *testing.T) {
	tests := []struct {
		name  string
		query string
		want  int
	}{
		{name: "default limit", query: "", want: http.StatusOK},
		{name: "minimum 1", query: "&limit=1", want: http.StatusOK},
		{name: "maximum 30", query: "&limit=30", want: http.StatusOK},
		{name: "below minimum 0", query: "&limit=0", want: http.StatusUnprocessableEntity},
		{name: "above maximum 31", query: "&limit=31", want: http.StatusUnprocessableEntity},
		{name: "not a number", query: "&limit=many", want: http.StatusUnprocessableEntity},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := suggestionsProbe(t).Get("/probe/" + uuid.NewString() + "/suggestions?product_id=" + productIDLower + test.query)
			if response.Code != test.want {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.want, response.Body)
			}
		})
	}
}

func TestSuggestOutfitItemsDefaultsLimitTo12(t *testing.T) {
	response := suggestionsProbe(t).Get("/probe/" + uuid.NewString() + "/suggestions?product_id=" + productIDLower)
	if strings.TrimSpace(response.Body.String()) != "12" {
		t.Fatalf("limit = %s, want 12", response.Body)
	}
}

func TestSuggestOutfitItemsProductIDBounds(t *testing.T) {
	ids := func(count int) string {
		var query string
		for range count {
			query += "&product_id=" + uuid.NewString()
		}
		return "?" + query[1:]
	}
	tests := []struct {
		name  string
		query string
		want  int
	}{
		{name: "one id", query: ids(1), want: http.StatusOK},
		{name: "ten ids", query: ids(10), want: http.StatusOK},
		{name: "eleven ids", query: ids(11), want: http.StatusUnprocessableEntity},
		{name: "duplicate id", query: "?product_id=" + productIDLower + "&product_id=" + strings.ToUpper(productIDLower), want: http.StatusBadRequest},
		{name: "not a uuid", query: "?product_id=nope", want: http.StatusUnprocessableEntity},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := suggestionsProbe(t).Get("/probe/" + uuid.NewString() + "/suggestions" + test.query)
			if response.Code != test.want {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.want, response.Body)
			}
		})
	}
}

func TestSuggestOutfitItemsTakesExactlyOneOfProductIDAndSlot(t *testing.T) {
	tests := []struct {
		name  string
		query string
		want  int
	}{
		{name: "product id", query: "?product_id=" + productIDLower, want: http.StatusOK},
		{name: "slot", query: "?slot=shoe", want: http.StatusOK},
		{name: "neither", query: "", want: http.StatusUnprocessableEntity},
		{name: "both", query: "?slot=shoe&product_id=" + productIDLower, want: http.StatusUnprocessableEntity},
		{name: "unknown slot", query: "?slot=hat", want: http.StatusUnprocessableEntity},
		{name: "slot with secondary types", query: "?slot=top&secondary_type=jacket&secondary_type=coat", want: http.StatusOK},
		{name: "slot with excluded secondary types", query: "?slot=top&exclude_secondary_type=jacket", want: http.StatusOK},
		{name: "unknown secondary type", query: "?slot=top&secondary_type=hat", want: http.StatusUnprocessableEntity},
		{name: "unknown excluded secondary type", query: "?slot=top&exclude_secondary_type=hoodie", want: http.StatusUnprocessableEntity},
		{name: "product id with secondary type", query: "?product_id=" + productIDLower + "&secondary_type=jacket", want: http.StatusUnprocessableEntity},
		{name: "shoe slot with secondary type", query: "?slot=shoe&secondary_type=jacket", want: http.StatusUnprocessableEntity},
		{name: "shoe slot with excluded secondary type", query: "?slot=shoe&exclude_secondary_type=jacket", want: http.StatusUnprocessableEntity},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := suggestionsProbe(t).Get("/probe/" + uuid.NewString() + "/suggestions" + test.query)
			if response.Code != test.want {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.want, response.Body)
			}
		})
	}
}

func newSuggestionService(db *sql.DB) services.OutfitService {
	return services.NewOutfitService(repository.New(db), "")
}

// insertSuggestionOutfit saves an outfit of the given products for a new user.
func insertSuggestionOutfit(t *testing.T, db *sql.DB, productIDs ...uuid.UUID) (outfitID, ownerID uuid.UUID) {
	t.Helper()

	ownerID = insertTestUser(t, db)
	outfit, _, err := repository.NewOutfitRepository(db).Create(context.Background(), models.CreateOutfitParams{Name: "fit", ProductIDs: productIDs}, ownerID)
	if err != nil {
		t.Fatalf("create outfit: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM outfits WHERE id = $1`, outfit.ID) })
	return outfit.ID, ownerID
}

func TestSuggestNonOwnerAndMissingOutfitReturnNotFound(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	product := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	outfitID, _ := insertSuggestionOutfit(t, db, product)
	strangerID := insertTestUser(t, db)

	tests := []struct {
		name     string
		outfitID uuid.UUID
	}{
		{name: "not the owner", outfitID: outfitID},
		{name: "nonexistent outfit", outfitID: uuid.New()},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			ctx := auth.WithUserID(context.Background(), strangerID)
			_, err := service.Suggest(ctx, test.outfitID, []uuid.UUID{product}, 12)
			wantNotFound(t, err)
		})
	}
}

func TestSuggestAcceptsProductOutsideOutfit(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	inOutfit := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	unsaved := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.2)})
	near := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.25)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, inOutfit)

	got, err := service.Suggest(auth.WithUserID(context.Background(), ownerID), outfitID, []uuid.UUID{unsaved}, 30)
	if err != nil {
		t.Fatalf("Suggest: %v", err)
	}
	ids := suggestedIDs(got[unsaved], []uuid.UUID{inOutfit, unsaved, near})
	if want := []uuid.UUID{near}; !slices.Equal(ids, want) {
		t.Fatalf("own products returned = %v, want %v: the requested product and the saved outfit's are excluded", ids, want)
	}
}

func TestSuggestUnknownProductReturnsNotFound(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	known := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, known)

	_, err := service.Suggest(auth.WithUserID(context.Background(), ownerID), outfitID, []uuid.UUID{known, uuid.New()}, 12)
	wantNotFound(t, err)
}

func TestSuggestAnswersEveryRequestedProduct(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	top := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0)})
	bottom := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom, embedding: productEmbedding(0)})
	nearTop := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	nearBottom := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom, embedding: productEmbedding(0.1)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, top, bottom)
	ownIDs := []uuid.UUID{top, bottom, nearTop, nearBottom}

	got, err := service.Suggest(auth.WithUserID(context.Background(), ownerID), outfitID, []uuid.UUID{top, bottom}, 30)
	if err != nil {
		t.Fatalf("Suggest: %v", err)
	}
	if len(got) != 2 {
		t.Fatalf("got %d entries, want 2", len(got))
	}
	if ids, want := suggestedIDs(got[top], ownIDs), []uuid.UUID{nearTop}; !slices.Equal(ids, want) {
		t.Fatalf("top suggestions = %v, want %v", ids, want)
	}
	if ids, want := suggestedIDs(got[bottom], ownIDs), []uuid.UUID{nearBottom}; !slices.Equal(ids, want) {
		t.Fatalf("bottom suggestions = %v, want %v", ids, want)
	}
}

// suggestedIDs keeps only ownIDs, since seeded products can share the slot.
func suggestedIDs(products []models.ProductResponse, ownIDs []uuid.UUID) []uuid.UUID {
	var ids []uuid.UUID
	for _, product := range products {
		if slices.Contains(ownIDs, product.ID) {
			ids = append(ids, product.ID)
		}
	}
	return ids
}

func TestSuggestWithoutEmbeddingReturnsEmptyList(t *testing.T) {
	db := openTestDB(t)
	logs := captureLogs(t)
	service := newSuggestionService(db)
	noEmbedding := insertSlotProduct(t, db, testProduct{slot: models.SlotTop})
	insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, noEmbedding)

	got, err := service.Suggest(auth.WithUserID(context.Background(), ownerID), outfitID, []uuid.UUID{noEmbedding}, 12)
	if err != nil {
		t.Fatalf("Suggest: %v", err)
	}
	products := got[noEmbedding]
	if products == nil || len(products) != 0 {
		t.Fatalf("products = %+v, want a non-nil empty list", products)
	}
	if !strings.Contains(logs.String(), `"level":"WARN"`) {
		t.Fatalf("logs = %s, want a warning", logs)
	}
}

func TestSuggestNeverReturnsTheOutfitsProducts(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	anchor := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0)})
	// the sibling is the second-closest top, so only the exclusion keeps it out
	sibling := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.05)})
	near := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	far := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.2)})
	otherSlot := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom, embedding: productEmbedding(0.1)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, anchor, sibling)
	ownIDs := []uuid.UUID{anchor, sibling, near, far, otherSlot}

	got, err := service.Suggest(auth.WithUserID(context.Background(), ownerID), outfitID, []uuid.UUID{anchor}, 30)
	if err != nil {
		t.Fatalf("Suggest: %v", err)
	}
	ids := suggestedIDs(got[anchor], ownIDs)
	if want := []uuid.UUID{near, far}; !slices.Equal(ids, want) {
		t.Fatalf("own products returned = %v, want %v, closest first", ids, want)
	}
}

func TestSuggestRespectsLimit(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	anchor := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0)})
	insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.2)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, anchor)

	got, err := service.Suggest(auth.WithUserID(context.Background(), ownerID), outfitID, []uuid.UUID{anchor}, 1)
	if err != nil {
		t.Fatalf("Suggest: %v", err)
	}
	if len(got[anchor]) != 1 {
		t.Fatalf("got %d products, want 1", len(got[anchor]))
	}
}

func TestSuggestOffersOnlyTheAnchorsSecondaryType(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	jacket := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new("jacket"), embedding: productEmbedding(0)})
	plainTop := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new(""), embedding: productEmbedding(0.01)})
	unlabeled := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.02)})
	// each candidate is closer to the anchors than the matching kind, so only the secondary type keeps it out
	nearJacket := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new("jacket"), embedding: productEmbedding(0.2)})
	nearPlainTop := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new(""), embedding: productEmbedding(0.21)})
	nearUnlabeled := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.003)})
	cardigan := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new("cardigan"), embedding: productEmbedding(0.005)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, jacket, plainTop, unlabeled)
	ownIDs := []uuid.UUID{jacket, plainTop, unlabeled, nearJacket, nearPlainTop, nearUnlabeled, cardigan}

	got, err := service.Suggest(auth.WithUserID(context.Background(), ownerID), outfitID, []uuid.UUID{jacket, plainTop, unlabeled}, 30)
	if err != nil {
		t.Fatalf("Suggest: %v", err)
	}
	if ids, want := suggestedIDs(got[jacket], ownIDs), []uuid.UUID{nearJacket}; !slices.Equal(ids, want) {
		t.Fatalf("jacket suggestions = %v, want only the other jacket %v", ids, want)
	}
	if ids, want := suggestedIDs(got[plainTop], ownIDs), []uuid.UUID{nearPlainTop}; !slices.Equal(ids, want) {
		t.Fatalf("plain top suggestions = %v, want only the other labeled plain top %v", ids, want)
	}
	// an anchor not labeled yet has no known kind, so it gets the whole slot in distance order
	if ids, want := suggestedIDs(got[unlabeled], ownIDs), []uuid.UUID{cardigan, nearUnlabeled, nearJacket, nearPlainTop}; !slices.Equal(ids, want) {
		t.Fatalf("unlabeled top suggestions = %v, want every other top %v", ids, want)
	}
}

func TestSuggestSkipsTheSecondaryTypeFilterForASlotWithNoTypes(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	bottom := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom, secondaryType: new(""), embedding: productEmbedding(0)})
	unlabeledBottom := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom, embedding: productEmbedding(0.01)})
	top := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new(""), embedding: productEmbedding(0)})
	unlabeledTop := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.01)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, bottom, top)
	ownIDs := []uuid.UUID{bottom, unlabeledBottom, top, unlabeledTop}

	got, err := service.Suggest(auth.WithUserID(context.Background(), ownerID), outfitID, []uuid.UUID{bottom, top}, 30)
	if err != nil {
		t.Fatalf("Suggest: %v", err)
	}
	if ids, want := suggestedIDs(got[bottom], ownIDs), []uuid.UUID{unlabeledBottom}; !slices.Equal(ids, want) {
		t.Fatalf("labeled bottom suggestions = %v, want the unlabeled bottom %v", ids, want)
	}
	if ids := suggestedIDs(got[top], ownIDs); len(ids) != 0 {
		t.Fatalf("labeled plain top suggestions = %v, want the unlabeled top filtered out", ids)
	}
}

func TestSuggestForSlotRanksByTheWholeOutfit(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	top := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0)})
	bottom := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom, embedding: productEmbedding(0.4)})
	// the outfit averages to a lean of 0.2, which by cosine distance is nearer a lean of 0.4 than one of 0
	likeBoth := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe, embedding: productEmbedding(0.2)})
	likeBottom := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe, embedding: productEmbedding(0.4)})
	likeTop := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe, embedding: productEmbedding(0)})
	otherSlot := insertSlotProduct(t, db, testProduct{slot: models.SlotAccessory, embedding: productEmbedding(0.2)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, top, bottom)
	ownIDs := []uuid.UUID{top, bottom, likeBoth, likeBottom, likeTop, otherSlot}

	got, err := service.SuggestForSlot(auth.WithUserID(context.Background(), ownerID), outfitID, models.SuggestForSlotParams{Slot: models.SlotShoe, Limit: 30})
	if err != nil {
		t.Fatalf("SuggestForSlot: %v", err)
	}
	if ids, want := suggestedIDs(got, ownIDs), []uuid.UUID{likeBoth, likeBottom, likeTop}; !slices.Equal(ids, want) {
		t.Fatalf("shoe suggestions = %v, want %v, closest to the outfit's average first", ids, want)
	}
}

func TestSuggestForSlotLeavesOutTheOutfitsPieces(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	top := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0)})
	// a shoe still in the saved outfit, which the canvas may have removed without saving
	savedShoe := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe, embedding: productEmbedding(0)})
	otherShoe := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe, embedding: productEmbedding(0.1)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, top, savedShoe)

	got, err := service.SuggestForSlot(auth.WithUserID(context.Background(), ownerID), outfitID, models.SuggestForSlotParams{Slot: models.SlotShoe, Limit: 30})
	if err != nil {
		t.Fatalf("SuggestForSlot: %v", err)
	}
	if ids, want := suggestedIDs(got, []uuid.UUID{top, savedShoe, otherShoe}), []uuid.UUID{otherShoe}; !slices.Equal(ids, want) {
		t.Fatalf("shoe suggestions = %v, want %v", ids, want)
	}
}

func TestSuggestForSlotWithoutEmbeddingsReturnsEmptyList(t *testing.T) {
	db := openTestDB(t)
	logs := captureLogs(t)
	service := newSuggestionService(db)
	noEmbedding := insertSlotProduct(t, db, testProduct{slot: models.SlotTop})
	insertSlotProduct(t, db, testProduct{slot: models.SlotShoe, embedding: productEmbedding(0.1)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, noEmbedding)

	got, err := service.SuggestForSlot(auth.WithUserID(context.Background(), ownerID), outfitID, models.SuggestForSlotParams{Slot: models.SlotShoe, Limit: 12})
	if err != nil {
		t.Fatalf("SuggestForSlot: %v", err)
	}
	if got == nil || len(got) != 0 {
		t.Fatalf("slot suggestions = %+v, want a non-nil empty list", got)
	}
	if !strings.Contains(logs.String(), `"level":"WARN"`) {
		t.Fatalf("logs = %s, want a warning", logs)
	}
}

func TestSuggestForSlotNonOwnerReturnsNotFound(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	top := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0)})
	outfitID, _ := insertSuggestionOutfit(t, db, top)
	strangerID := insertTestUser(t, db)

	_, err := service.SuggestForSlot(auth.WithUserID(context.Background(), strangerID), outfitID, models.SuggestForSlotParams{Slot: models.SlotShoe, Limit: 12})
	wantNotFound(t, err)
}

func TestSuggestForSlotFiltersBySecondaryType(t *testing.T) {
	db := openTestDB(t)
	service := newSuggestionService(db)
	shoe := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe, embedding: productEmbedding(0)})
	jacket := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new("jacket"), embedding: productEmbedding(0.01)})
	coat := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new("coat"), embedding: productEmbedding(0.02)})
	cardigan := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new("cardigan"), embedding: productEmbedding(0.03)})
	plainTop := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, secondaryType: new(""), embedding: productEmbedding(0.04)})
	unlabeled := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.05)})
	outfitID, ownerID := insertSuggestionOutfit(t, db, shoe)
	ownIDs := []uuid.UUID{shoe, jacket, coat, cardigan, plainTop, unlabeled}
	jacketTypes := []models.TopSecondaryType{"blazer", "jacket", "coat", "poncho"}

	tests := []struct {
		name   string
		filter models.SecondaryTypeFilter
		want   []uuid.UUID
	}{
		{name: "no filter", want: []uuid.UUID{jacket, coat, cardigan, plainTop, unlabeled}},
		{name: "jacket card", filter: models.SecondaryTypeFilter{SecondaryTypes: jacketTypes}, want: []uuid.UUID{jacket, coat}},
		// a plain top ('') and one not labeled yet (NULL) both stay on the Top card
		{name: "top card", filter: models.SecondaryTypeFilter{ExcludeSecondaryTypes: jacketTypes}, want: []uuid.UUID{cardigan, plainTop, unlabeled}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			params := models.SuggestForSlotParams{Slot: models.SlotTop, SecondaryTypeFilter: test.filter, Limit: 30}
			got, err := service.SuggestForSlot(auth.WithUserID(context.Background(), ownerID), outfitID, params)
			if err != nil {
				t.Fatalf("SuggestForSlot: %v", err)
			}
			if ids := suggestedIDs(got, ownIDs); !slices.Equal(ids, test.want) {
				t.Fatalf("top suggestions = %v, want %v", ids, test.want)
			}
		})
	}
}
