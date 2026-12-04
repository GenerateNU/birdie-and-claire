package tests

import (
	"context"
	"database/sql"
	"errors"
	"math/rand/v2"
	"slices"
	"testing"
	"time"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/services"
	"birdie-and-claire/internal/utils/pagination"

	"github.com/google/uuid"
	"github.com/pgvector/pgvector-go"
)

type searchProduct struct {
	slot          models.ProductSlot
	title         string
	productType   *string
	secondaryType *string
	tags          []string
	// nil stores NULL
	embedding []float32
}

// insertSearchProduct inserts an active Birdie & Claire product that ownerID owns. The searches filter on owned_only,
// so the shared database's other products never show up in them.
func insertSearchProduct(t *testing.T, db *sql.DB, ownerID uuid.UUID, product searchProduct) uuid.UUID {
	t.Helper()

	if product.tags == nil {
		product.tags = []string{}
	}
	var embedding any
	if product.embedding != nil {
		embedding = pgvector.NewVector(product.embedding)
	}
	var id uuid.UUID
	err := db.QueryRowContext(context.Background(), `
		INSERT INTO products (shopify_id, handle, title, slot, source, product_type, secondary_type, tags, embedding)
		VALUES ($1, 'test-product', $2, $3, 'birdie_and_claire', $4, $5, $6, $7)
		RETURNING id
	`, rand.Int64(), product.title, product.slot, product.productType, product.secondaryType, product.tags, embedding).Scan(&id)
	if err != nil {
		t.Fatalf("insert product: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM products WHERE id = $1`, id) })
	if err := repository.New(db).OwnedProduct.AddOwnedProducts(context.Background(), ownerID, []uuid.UUID{id}); err != nil {
		t.Fatalf("own product: %v", err)
	}
	return id
}

// searchOwned searches the user's own products, splitting search the way the controller does.
func searchOwned(t *testing.T, ctx context.Context, service services.ProductService, filter models.BirdieAndClaireProductFilter, search string, params pagination.CursorParams) models.BirdieAndClaireProductPage {
	t.Helper()

	filter.OwnedOnly = true
	filter.SearchWords = models.SplitSearchWords(search)
	page, err := service.ListBirdieAndClaireProducts(ctx, filter, params)
	if err != nil {
		t.Fatalf("search %q: %v", search, err)
	}
	return page
}

func inSlot(slot models.ProductSlot) models.BirdieAndClaireProductFilter {
	return models.BirdieAndClaireProductFilter{Slots: []models.ProductSlot{slot}}
}

func catalogIDs(products []models.BirdieAndClaireProductResponse) []uuid.UUID {
	ids := make([]uuid.UUID, 0, len(products))
	for _, product := range products {
		ids = append(ids, product.ID)
	}
	return ids
}

func similarIDs(products []models.BirdieAndClaireProductResponse) []uuid.UUID {
	ids := make([]uuid.UUID, 0, len(products))
	for _, product := range products {
		if product.Similar {
			ids = append(ids, product.ID)
		}
	}
	return ids
}

// The products have no embeddings, so no search here is topped up and every item is a text match.
func TestSearchMatchesTheStartOfAWordForEveryWord(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	sweaters := "Sweaters"
	slipDress := "slip_dress"

	redSweater := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotTop, title: "Nora Red Pullover", productType: &sweaters, tags: []string{"Knitwear"}})
	blueSweater := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotTop, title: "Donna Blue Mock-Neck Wrap", productType: &sweaters})
	tailored := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotTop, title: "Tailored Shirt"})
	wool := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotTop, title: "Wool 50% Blend Tee"})
	// matches "50%" only if % were a wildcard
	unescapedPercentMatch := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotTop, title: "Wool 500 Blend Tee"})
	slip := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotOnePiece, title: "Ivy", secondaryType: &slipDress})
	service := services.NewProductService(repository.New(db), &fakeEmbedder{embedding: queryEmbedding})

	cases := []struct {
		name   string
		slot   models.ProductSlot
		search string
		want   []uuid.UUID
	}{
		{"a word, any case, not inside another word", models.SlotTop, "RED", []uuid.UUID{redSweater}},
		{"words across title, type and tags", models.SlotTop, "red sweaters knitwear", []uuid.UUID{redSweater}},
		{"the start of a word", models.SlotTop, "sweater", []uuid.UUID{blueSweater, redSweater}},
		{"after a hyphen", models.SlotTop, "neck", []uuid.UUID{blueSweater}},
		{"wildcards match only themselves", models.SlotTop, "50%", []uuid.UUID{wool}},
		{"after an underscore", models.SlotOnePiece, "slip_dress", []uuid.UUID{slip}},
		{"blank keeps every product", models.SlotTop, "  ", []uuid.UUID{unescapedPercentMatch, wool, tailored, blueSweater, redSweater}},
	}
	for _, tc := range cases {
		page := searchOwned(t, ctx, service, inSlot(tc.slot), tc.search, cursorParams(t, 50, ""))
		if got := catalogIDs(page.Items); !slices.Equal(got, tc.want) {
			t.Errorf("%s: %q = %v, want %v", tc.name, tc.search, got, tc.want)
		}
		if got := similarIDs(page.Items); len(got) != 0 || page.Total != len(tc.want) {
			t.Errorf("%s: similar %v, total %d; want none, %d", tc.name, got, page.Total, len(tc.want))
		}
	}
}

func TestSearchTopsUpAShortPageWithSimilarProducts(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	boots := "Boots"

	// The match is also the closest product, so leaving it out of the top-up is what keeps it from repeating.
	match := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Strappy Heel", embedding: productEmbedding(0)})
	far := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Far", embedding: productEmbedding(2)})
	near := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Near", embedding: productEmbedding(0.1)})
	insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Unembedded"})
	insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Excluded type", productType: &boots, embedding: productEmbedding(0)})
	insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotTop, title: "Other slot", embedding: productEmbedding(0)})
	emb := &fakeEmbedder{embedding: queryEmbedding}
	service := services.NewProductService(repository.New(db), emb)
	filter := inSlot(models.SlotShoe)
	filter.ExcludeProductType = boots

	cases := []struct {
		name        string
		search      string
		limit       int
		want        []uuid.UUID
		wantSimilar []uuid.UUID
	}{
		{"a partial match leads, then the filter's closest", "strappy", 50, []uuid.UUID{match, near, far}, []uuid.UUID{near, far}},
		{"no match is all similar", "  cozy boots ", 50, []uuid.UUID{match, near, far}, []uuid.UUID{match, near, far}},
		{"the top-up stops at the limit", "strappy", 2, []uuid.UUID{match, near}, []uuid.UUID{near}},
	}
	for _, tc := range cases {
		page := searchOwned(t, ctx, service, filter, tc.search, cursorParams(t, tc.limit, ""))
		if got := catalogIDs(page.Items); !slices.Equal(got, tc.want) {
			t.Errorf("%s: items = %v, want %v", tc.name, got, tc.want)
		}
		if got := similarIDs(page.Items); !slices.Equal(got, tc.wantSimilar) {
			t.Errorf("%s: similar = %v, want %v", tc.name, got, tc.wantSimilar)
		}
		if page.Total != len(tc.want) || page.HasMore || page.NextCursor != nil {
			t.Errorf("%s: total %d, has_more %v, cursor %v; want %d, false, nil", tc.name, page.Total, page.HasMore, page.NextCursor, len(tc.want))
		}
	}
	if !slices.Contains(emb.phrases, "cozy boots") {
		t.Errorf("embedded %q, want the search's words", emb.phrases)
	}
}

func TestSearchWithAFullPageOfMatchesIsNotToppedUp(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Heel One", embedding: productEmbedding(0)})
	insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Heel Two", embedding: productEmbedding(0.1)})
	insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Flat", embedding: productEmbedding(0)})
	emb := &fakeEmbedder{embedding: queryEmbedding}
	service := services.NewProductService(repository.New(db), emb)

	page := searchOwned(t, ctx, service, inSlot(models.SlotShoe), "heel", cursorParams(t, 2, ""))
	if len(page.Items) != 2 || len(similarIDs(page.Items)) != 0 || page.Total != 2 {
		t.Errorf("items %v, total %d; want the 2 matches only", catalogIDs(page.Items), page.Total)
	}
	if len(emb.phrases) != 0 {
		t.Errorf("embedded %q, want nothing", emb.phrases)
	}
}

func TestSearchLaterPageIsNotToppedUp(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Near", embedding: productEmbedding(0.1)})
	emb := &fakeEmbedder{embedding: queryEmbedding}
	service := services.NewProductService(repository.New(db), emb)

	cursor, err := pagination.CursorFields{"sorted_at": time.Now(), "id": uuid.New()}.Encode()
	if err != nil {
		t.Fatalf("encode cursor: %v", err)
	}
	page := searchOwned(t, ctx, service, inSlot(models.SlotShoe), "heels", cursorParams(t, 24, cursor))
	if len(page.Items) != 0 || page.Total != 0 {
		t.Errorf("items %v, total %d; want none", catalogIDs(page.Items), page.Total)
	}
	if len(emb.phrases) != 0 {
		t.Errorf("embedded %q, want nothing", emb.phrases)
	}
}

func TestSearchDoesNotEmbedWithoutWordsOrProducts(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	emb := &fakeEmbedder{embedding: queryEmbedding}
	service := services.NewProductService(repository.New(db), emb)

	// The new user owns nothing, so every search comes back empty before any similar products are looked for.
	for _, search := range []string{"", "   ", "heels"} {
		page := searchOwned(t, ctx, service, inSlot(models.SlotShoe), search, cursorParams(t, 24, ""))
		if len(page.Items) != 0 {
			t.Errorf("%q: items %v, want none", search, catalogIDs(page.Items))
		}
	}
	if len(emb.phrases) != 0 {
		t.Errorf("embedded %q, want nothing", emb.phrases)
	}
}

func TestSearchWithoutSimilarProductsReturnsTheTextMatch(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	// Unembedded, as every product is while the catalog sync rebuilds embeddings.
	insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotShoe, title: "Near"})
	embedded := insertSearchProduct(t, db, userID, searchProduct{slot: models.SlotTop, title: "Near", embedding: productEmbedding(0.1)})

	cases := []struct {
		name   string
		slot   models.ProductSlot
		search string
		emb    *fakeEmbedder
		want   []uuid.UUID
	}{
		{"no product has an embedding", models.SlotShoe, "heels", &fakeEmbedder{embedding: queryEmbedding}, []uuid.UUID{}},
		{"the embedder fails", models.SlotTop, "heels", &fakeEmbedder{err: errors.New("modal is down")}, []uuid.UUID{}},
		{"the embedder fails after a match", models.SlotTop, "near", &fakeEmbedder{err: errors.New("modal is down")}, []uuid.UUID{embedded}},
	}
	for _, tc := range cases {
		service := services.NewProductService(repository.New(db), tc.emb)
		page := searchOwned(t, ctx, service, inSlot(tc.slot), tc.search, cursorParams(t, 24, ""))
		if got := catalogIDs(page.Items); !slices.Equal(got, tc.want) {
			t.Errorf("%s: items %v, want %v", tc.name, got, tc.want)
		}
		if len(similarIDs(page.Items)) != 0 || page.Total != len(tc.want) {
			t.Errorf("%s: similar %v, total %d; want none, %d", tc.name, similarIDs(page.Items), page.Total, len(tc.want))
		}
	}
}
