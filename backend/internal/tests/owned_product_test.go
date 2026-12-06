package tests

import (
	"context"
	"database/sql"
	"errors"
	"math/rand/v2"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/config"
	"birdie-and-claire/internal/controllers"
	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/server"
	"birdie-and-claire/internal/services"
	"birdie-and-claire/internal/utils/pagination"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"
	"github.com/google/uuid"
)

type addPiecesProbeInput struct {
	controllers.AddOwnedProductsInput
}

type addPiecesProbeOutput struct {
	Body struct {
		ProductCount int `json:"product_count"`
	}
}

// addPiecesProbe reports what AddOwnedProductsInput let through, via the real Huma pipeline,
// so struct-tag validation and Resolve both run without a database behind them.
func addPiecesProbe(t *testing.T) humatest.TestAPI {
	t.Helper()

	_, api := humatest.New(t, server.APIConfig(&config.Configuration{}))
	huma.Register(api, huma.Operation{
		OperationID: "add-pieces-probe",
		Method:      http.MethodPost,
		Path:        "/probe",
	}, func(_ context.Context, input *addPiecesProbeInput) (*addPiecesProbeOutput, error) {
		output := &addPiecesProbeOutput{}
		output.Body.ProductCount = len(input.Body.ProductIDs)
		return output, nil
	})
	return api
}

func newProductIDs(count int) []string {
	ids := make([]string, count)
	for i := range ids {
		ids[i] = uuid.NewString()
	}
	return ids
}

func TestAddPiecesValidatesProductIDs(t *testing.T) {
	tests := []struct {
		name       string
		body       map[string]any
		wantStatus int
	}{
		{name: "one", body: map[string]any{"product_ids": newProductIDs(1)}, wantStatus: http.StatusOK},
		{name: "fifty", body: map[string]any{"product_ids": newProductIDs(50)}, wantStatus: http.StatusOK},
		{name: "fifty one", body: map[string]any{"product_ids": newProductIDs(51)}, wantStatus: http.StatusUnprocessableEntity},
		{name: "empty", body: map[string]any{"product_ids": []string{}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "missing", body: map[string]any{}, wantStatus: http.StatusUnprocessableEntity},
		{name: "duplicate in another case", body: map[string]any{"product_ids": []string{productIDLower, productIDUpper}}, wantStatus: http.StatusBadRequest},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := addPiecesProbe(t).Post("/probe", test.body)
			if response.Code != test.wantStatus {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.wantStatus, response.Body)
			}
		})
	}
}

// A key in another casing is not the field, so only the exact key is validated and decoded.
func TestAddPiecesIgnoresKeysInDifferentCasing(t *testing.T) {
	tests := []struct {
		name string
		body string
	}{
		{name: "empty PRODUCT_IDS beside product_ids", body: `{"product_ids": ["` + productIDLower + `"], "PRODUCT_IDS": []}`},
		{name: "longer PRODUCT_IDS beside product_ids", body: `{"product_ids": ["` + productIDLower + `"], "PRODUCT_IDS": ["` + productIDOther + `", "` + productIDUpper + `"]}`},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := addPiecesProbe(t).Post("/probe", strings.NewReader(test.body))
			if response.Code != http.StatusOK {
				t.Fatalf("status = %d, want %d: %s", response.Code, http.StatusOK, response.Body)
			}
			if !strings.Contains(response.Body.String(), `"product_count":1`) {
				t.Fatalf("body = %s, want only the exact key's one product", response.Body)
			}
		})
	}
}

// Huma validates and decodes the body in two passes, so a repeated key has to fail the decode instead of picking a winner.
func TestAddPiecesRejectsRepeatedKeys(t *testing.T) {
	body := `{"product_ids": ["` + productIDLower + `"], "product_ids": []}`

	response := addPiecesProbe(t).Post("/probe", strings.NewReader(body))
	if response.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d: %s", response.Code, http.StatusBadRequest, response.Body)
	}
	if !strings.Contains(response.Body.String(), "duplicate object member name") {
		t.Fatalf("body = %s, want it to name the duplicate key", response.Body)
	}
}

// insertTestProductAt inserts a product with the given created_at, to control where it sorts in the catalog.
func insertTestProductAt(t *testing.T, db *sql.DB, createdAt time.Time) uuid.UUID {
	t.Helper()

	var id uuid.UUID
	err := db.QueryRowContext(context.Background(), `
		INSERT INTO products (shopify_id, handle, title, slot, created_at)
		VALUES ($1, 'test-product', 'Test product', 'top', $2)
		RETURNING id
	`, rand.Int64(), createdAt).Scan(&id)
	if err != nil {
		t.Fatalf("insert product: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM products WHERE id = $1`, id) })
	return id
}

// cursorParams decodes cursor the way Huma does at the boundary.
func cursorParams(t *testing.T, limit int, cursor string) pagination.CursorParams {
	t.Helper()

	params := pagination.CursorParams{Limit: limit, Cursor: cursor}
	if errs := params.Resolve(nil); len(errs) > 0 {
		t.Fatalf("resolve cursor: %v", errs)
	}
	return params
}

func ownedIDs(products []models.OwnedProductResponse) []uuid.UUID {
	ids := make([]uuid.UUID, 0, len(products))
	for _, product := range products {
		ids = append(ids, product.ID)
	}
	return ids
}

func productIDs(products []models.ProductResponse) []uuid.UUID {
	ids := make([]uuid.UUID, 0, len(products))
	for _, product := range products {
		ids = append(ids, product.ID)
	}
	return ids
}

// Each Add is its own statement, so each gets a later now() and the list order is the add order reversed.
func TestPiecesListMostRecentlyAddedFirstAcrossPages(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	service := services.NewOwnedProductService(repository.New(db))
	first, second, third := insertTestProduct(t, db), insertTestProduct(t, db), insertTestProduct(t, db)

	for _, productID := range []uuid.UUID{first, second, third} {
		if err := service.AddOwnedProducts(ctx, []uuid.UUID{productID}); err != nil {
			t.Fatalf("add %s: %v", productID, err)
		}
	}

	page, err := service.ListOwnedProducts(ctx, models.OwnedProductFilter{}, cursorParams(t, 2, ""))
	if err != nil {
		t.Fatalf("list first page: %v", err)
	}
	if got := ownedIDs(page.Items); !slices.Equal(got, []uuid.UUID{third, second}) || !page.HasMore || page.NextCursor == nil {
		t.Fatalf("first page = %v, has_more %v, cursor %v; want [third second] and more", got, page.HasMore, page.NextCursor)
	}

	page, err = service.ListOwnedProducts(ctx, models.OwnedProductFilter{}, cursorParams(t, 2, *page.NextCursor))
	if err != nil {
		t.Fatalf("list second page: %v", err)
	}
	if got := ownedIDs(page.Items); !slices.Equal(got, []uuid.UUID{first}) || page.HasMore || page.NextCursor != nil {
		t.Fatalf("second page = %v, has_more %v; want [first] and no more", got, page.HasMore)
	}
	if page.Items[0].AddedAt.IsZero() || page.Items[0].Title != "Test product" {
		t.Errorf("item = %+v, want the product's fields and when it was added", page.Items[0])
	}
}

// Each Add is its own statement, so every list comes in the add order reversed.
func TestPiecesListByFilterKeepsDemoAndInactiveProducts(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	service := services.NewOwnedProductService(repository.New(db))
	now := time.Now()
	sweaters := "Sweaters"
	tunics := "Tunics"
	birdieAndClaire := models.SourceBirdieAndClaire
	const active, inactive = true, false

	shoe := insertCatalogProduct(t, db, birdieAndClaire, models.SlotShoe, nil, active, now)
	bottom := insertCatalogProduct(t, db, birdieAndClaire, models.SlotBottom, nil, active, now)
	sweater := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, &sweaters, active, now)
	untypedTop := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, nil, active, now)
	top := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, &tunics, active, now)
	inactiveTop := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, nil, inactive, now)
	demoTop := insertCatalogProduct(t, db, models.SourceDemo, models.SlotTop, nil, active, now)
	unownedTop := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, nil, active, now)

	for _, productID := range []uuid.UUID{shoe, bottom, sweater, untypedTop, top, inactiveTop, demoTop} {
		if err := service.AddOwnedProducts(ctx, []uuid.UUID{productID}); err != nil {
			t.Fatalf("add %s: %v", productID, err)
		}
	}

	tops := []models.ProductSlot{models.SlotTop}
	cases := []struct {
		name   string
		filter models.OwnedProductFilter
		want   []uuid.UUID
	}{
		{name: "no filter", filter: models.OwnedProductFilter{}, want: []uuid.UUID{demoTop, inactiveTop, top, untypedTop, sweater, bottom, shoe}},
		{name: "excluded type", filter: models.OwnedProductFilter{Slots: tops, ProductTypeFilter: models.ProductTypeFilter{ExcludeProductType: sweaters}}, want: []uuid.UUID{demoTop, inactiveTop, top, untypedTop}},
		{name: "one type", filter: models.OwnedProductFilter{Slots: tops, ProductTypeFilter: models.ProductTypeFilter{ProductType: sweaters}}, want: []uuid.UUID{sweater}},
		{name: "several slots", filter: models.OwnedProductFilter{Slots: []models.ProductSlot{models.SlotBottom, models.SlotShoe}}, want: []uuid.UUID{bottom, shoe}},
	}
	for _, tc := range cases {
		page, err := service.ListOwnedProducts(ctx, tc.filter, cursorParams(t, 10, ""))
		if err != nil {
			t.Fatalf("list %s: %v", tc.name, err)
		}
		if got := ownedIDs(page.Items); !slices.Equal(got, tc.want) {
			t.Errorf("%s = %v, want %v (unowned %v left out)", tc.name, got, tc.want, unownedTop)
		}
	}
}

// The slot enum comes from ProductSlot's Schema rather than a tag, so only the real Huma pipeline checks it.
func TestListPiecesValidatesSlots(t *testing.T) {
	_, api := humatest.New(t, server.APIConfig(&config.Configuration{}))
	huma.Register(api, huma.Operation{
		OperationID: "list-pieces-probe",
		Method:      http.MethodGet,
		Path:        "/probe",
	}, func(_ context.Context, _ *controllers.ListOwnedProductsInput) (*struct{}, error) {
		return nil, nil
	})

	tests := []struct {
		name       string
		query      string
		wantStatus int
	}{
		{name: "every slot", query: "?slot=top&slot=one_piece&slot=bottom&slot=shoe&slot=accessory&product_type=Sweaters", wantStatus: http.StatusNoContent},
		{name: "no slot", query: "", wantStatus: http.StatusNoContent},
		{name: "unknown slot", query: "?slot=hat", wantStatus: http.StatusUnprocessableEntity},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := api.Get("/probe" + test.query)
			if response.Code != test.wantStatus {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.wantStatus, response.Body)
			}
		})
	}
}

func TestPiecesAddIsIdempotentAndScopedToTheUser(t *testing.T) {
	db := openTestDB(t)
	repo := repository.New(db).OwnedProduct
	owner, other := insertTestUser(t, db), insertTestUser(t, db)
	owned, alsoOwned := insertTestProduct(t, db), insertTestProduct(t, db)
	ctx := context.Background()

	if err := repo.AddOwnedProducts(ctx, owner, []uuid.UUID{owned}); err != nil {
		t.Fatalf("add: %v", err)
	}
	before, err := repo.ListOwnedProducts(ctx, owner, models.OwnedProductFilter{}, cursorParams(t, 10, ""))
	if err != nil {
		t.Fatalf("list: %v", err)
	}

	// One already owned, one new: the owned one keeps its added_at, the new one is added.
	if err := repo.AddOwnedProducts(ctx, owner, []uuid.UUID{owned, alsoOwned}); err != nil {
		t.Fatalf("add again: %v", err)
	}
	after, err := repo.ListOwnedProducts(ctx, owner, models.OwnedProductFilter{}, cursorParams(t, 10, ""))
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if got := ownedIDs(after.Items); !slices.Equal(got, []uuid.UUID{alsoOwned, owned}) {
		t.Fatalf("pieces = %v, want [alsoOwned owned]", got)
	}
	if !after.Items[1].AddedAt.Equal(before.Items[0].AddedAt) {
		t.Errorf("re-adding moved added_at from %v to %v", before.Items[0].AddedAt, after.Items[1].AddedAt)
	}

	otherPieces, err := repo.ListOwnedProducts(ctx, other, models.OwnedProductFilter{}, cursorParams(t, 10, ""))
	if err != nil {
		t.Fatalf("list other user: %v", err)
	}
	if len(otherPieces.Items) != 0 {
		t.Errorf("other user's pieces = %v, want none", ownedIDs(otherPieces.Items))
	}
}

func TestPiecesAddForeignKeyViolations(t *testing.T) {
	db := openTestDB(t)
	repo := repository.New(db).OwnedProduct
	ctx := context.Background()
	productID := insertTestProduct(t, db)
	userID := insertTestUser(t, db)

	tests := []struct {
		name       string
		userID     uuid.UUID
		productIDs []uuid.UUID
		want       int
	}{
		{name: "unknown user", userID: uuid.New(), productIDs: []uuid.UUID{productID}, want: http.StatusNotFound},
		{name: "unknown product", userID: userID, productIDs: []uuid.UUID{productID, uuid.New()}, want: http.StatusConflict},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			err := repo.AddOwnedProducts(ctx, test.userID, test.productIDs)
			if got := statusOf(t, errs.ToHuma(ctx, err)); got != test.want {
				t.Fatalf("status = %d, want %d: %v", got, test.want, err)
			}
		})
	}

	// One statement, so the known product in the failed request was not added either.
	pieces, err := repo.ListOwnedProducts(ctx, userID, models.OwnedProductFilter{}, cursorParams(t, 10, ""))
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if len(pieces.Items) != 0 {
		t.Errorf("pieces = %v, want none after the failed add", ownedIDs(pieces.Items))
	}
}

func TestPiecesRemove(t *testing.T) {
	db := openTestDB(t)
	repo := repository.New(db).OwnedProduct
	ctx := context.Background()
	owner, other := insertTestUser(t, db), insertTestUser(t, db)
	productID := insertTestProduct(t, db)

	for _, userID := range []uuid.UUID{owner, other} {
		if err := repo.AddOwnedProducts(ctx, userID, []uuid.UUID{productID}); err != nil {
			t.Fatalf("add: %v", err)
		}
	}

	if err := repo.RemoveOwnedProduct(ctx, owner, productID); err != nil {
		t.Fatalf("remove: %v", err)
	}
	if got := statusOf(t, errs.ToHuma(ctx, repo.RemoveOwnedProduct(ctx, owner, productID))); got != http.StatusNotFound {
		t.Errorf("removing again: status = %d, want %d", got, http.StatusNotFound)
	}

	otherPieces, err := repo.ListOwnedProducts(ctx, other, models.OwnedProductFilter{}, cursorParams(t, 10, ""))
	if err != nil {
		t.Fatalf("list other user: %v", err)
	}
	if got := ownedIDs(otherPieces.Items); !slices.Equal(got, []uuid.UUID{productID}) {
		t.Errorf("other user's pieces = %v, want the product still there", got)
	}
}

func TestPiecesCascadeWithUserAndProduct(t *testing.T) {
	db := openTestDB(t)
	repo := repository.New(db).OwnedProduct
	ctx := context.Background()
	userID := insertTestUser(t, db)
	keptProduct, deletedProduct := insertTestProduct(t, db), insertTestProduct(t, db)

	if err := repo.AddOwnedProducts(ctx, userID, []uuid.UUID{keptProduct, deletedProduct}); err != nil {
		t.Fatalf("add: %v", err)
	}

	if _, err := db.ExecContext(ctx, `DELETE FROM products WHERE id = $1`, deletedProduct); err != nil {
		t.Fatalf("delete product: %v", err)
	}
	pieces, err := repo.ListOwnedProducts(ctx, userID, models.OwnedProductFilter{}, cursorParams(t, 10, ""))
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if got := ownedIDs(pieces.Items); !slices.Equal(got, []uuid.UUID{keptProduct}) {
		t.Fatalf("pieces after deleting a product = %v, want [keptProduct]", got)
	}

	if _, err := db.ExecContext(ctx, `DELETE FROM users WHERE id = $1`, userID); err != nil {
		t.Fatalf("delete user: %v", err)
	}
	var remaining int
	if err := db.QueryRowContext(ctx, `SELECT count(*) FROM owned_products WHERE user_id = $1`, userID).Scan(&remaining); err != nil {
		t.Fatalf("count owned products: %v", err)
	}
	if remaining != 0 {
		t.Errorf("owned products after deleting the user = %d, want 0", remaining)
	}
}

// The test products sit far in the future, so they lead the catalog regardless of what else is in it.
func TestProductsListNewestFirstWithoutOwnedAcrossPages(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	future := time.Now().AddDate(100, 0, 0)
	newest := insertTestProductAt(t, db, future.Add(3*time.Hour))
	owned := insertTestProductAt(t, db, future.Add(2*time.Hour))
	older := insertTestProductAt(t, db, future.Add(time.Hour))

	if err := repository.New(db).OwnedProduct.AddOwnedProducts(context.Background(), userID, []uuid.UUID{owned}); err != nil {
		t.Fatalf("add owned: %v", err)
	}
	service := services.NewProductService(repository.New(db), &fakeEmbedder{})

	page, err := service.ListUnownedProducts(ctx, cursorParams(t, 1, ""))
	if err != nil {
		t.Fatalf("list first page: %v", err)
	}
	if got := productIDs(page.Items); !slices.Equal(got, []uuid.UUID{newest}) || !page.HasMore || page.NextCursor == nil {
		t.Fatalf("first page = %v, has_more %v; want [newest] and more", got, page.HasMore)
	}

	page, err = service.ListUnownedProducts(ctx, cursorParams(t, 1, *page.NextCursor))
	if err != nil {
		t.Fatalf("list second page: %v", err)
	}
	if got := productIDs(page.Items); !slices.Equal(got, []uuid.UUID{older}) {
		t.Fatalf("second page = %v, want [older], skipping the owned product", got)
	}
	if strings.TrimSpace(page.Items[0].Title) == "" {
		t.Errorf("item = %+v, want the product's fields", page.Items[0])
	}
}

func insertCatalogProduct(t *testing.T, db *sql.DB, source models.ProductSource, slot models.ProductSlot, productType *string, active bool, createdAt time.Time) uuid.UUID {
	t.Helper()

	var id uuid.UUID
	err := db.QueryRowContext(context.Background(), `
		INSERT INTO products (shopify_id, handle, title, slot, source, product_type, active, created_at)
		VALUES ($1, 'test-product', 'Test product', $2, $3, $4, $5, $6)
		RETURNING id
	`, rand.Int64(), slot, source, productType, active, createdAt).Scan(&id)
	if err != nil {
		t.Fatalf("insert product: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM products WHERE id = $1`, id) })
	return id
}

// The test products sit far in the future, so each filter's first page starts with them. Totals also count the
// shared database's other products, so only the owned-only total is exact: the user is new.
func TestBirdieAndClaireProductsListByFilter(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	future := time.Now().AddDate(100, 0, 0)
	sweaters := "Sweaters"
	tunics := "Tunics"
	topType := "Tops"
	birdieAndClaire := models.SourceBirdieAndClaire
	const active, inactive = true, false

	ownedTop := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, nil, active, future.Add(12*time.Hour))
	inactiveTop := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, nil, inactive, future.Add(11*time.Hour))
	demoTop := insertCatalogProduct(t, db, models.SourceDemo, models.SlotTop, nil, active, future.Add(10*time.Hour))
	top := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, &tunics, active, future.Add(9*time.Hour))
	untypedTop := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, nil, active, future.Add(8*time.Hour))
	sweater := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, &sweaters, active, future.Add(7*time.Hour))
	labeledSweater := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, nil, active, future.Add(8*time.Hour+30*time.Minute))
	if _, err := db.Exec(`UPDATE products SET secondary_type = 'sweater' WHERE id = $1`, labeledSweater); err != nil {
		t.Fatalf("label sweater: %v", err)
	}
	typedCardigan := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, &topType, active, future.Add(9*time.Hour+30*time.Minute))
	if _, err := db.Exec(`UPDATE products SET secondary_type = 'cardigan' WHERE id = $1`, typedCardigan); err != nil {
		t.Fatalf("label cardigan: %v", err)
	}
	bottom := insertCatalogProduct(t, db, birdieAndClaire, models.SlotBottom, nil, active, future.Add(6*time.Hour))
	onePiece := insertCatalogProduct(t, db, birdieAndClaire, models.SlotOnePiece, nil, active, future.Add(5*time.Hour))
	ownedShoe := insertCatalogProduct(t, db, birdieAndClaire, models.SlotShoe, nil, active, future.Add(4*time.Hour))

	owned := []uuid.UUID{ownedTop, inactiveTop, demoTop, ownedShoe}
	if err := repository.New(db).OwnedProduct.AddOwnedProducts(context.Background(), userID, owned); err != nil {
		t.Fatalf("add owned: %v", err)
	}
	service := services.NewProductService(repository.New(db), &fakeEmbedder{})

	cases := []struct {
		name   string
		filter models.BirdieAndClaireProductFilter
		want   []uuid.UUID
	}{
		{"excluded type", models.BirdieAndClaireProductFilter{Slots: []models.ProductSlot{models.SlotTop}, ProductTypeFilter: models.ProductTypeFilter{ExcludeProductType: sweaters}}, []uuid.UUID{ownedTop, typedCardigan, top, untypedTop}},
		{"one type", models.BirdieAndClaireProductFilter{Slots: []models.ProductSlot{models.SlotTop}, ProductTypeFilter: models.ProductTypeFilter{ProductType: sweaters}}, []uuid.UUID{labeledSweater, sweater}},
		{"several slots", models.BirdieAndClaireProductFilter{Slots: []models.ProductSlot{models.SlotBottom, models.SlotOnePiece}}, []uuid.UUID{bottom, onePiece}},
		{"owned only", models.BirdieAndClaireProductFilter{Slots: []models.ProductSlot{models.SlotTop, models.SlotBottom}, OwnedOnly: true}, []uuid.UUID{ownedTop}},
	}
	for _, tc := range cases {
		page, err := service.ListBirdieAndClaireProducts(ctx, tc.filter, cursorParams(t, len(tc.want), ""))
		if err != nil {
			t.Fatalf("list %s: %v", tc.name, err)
		}
		got := make([]uuid.UUID, 0, len(page.Items))
		for _, item := range page.Items {
			got = append(got, item.ID)
			if item.Owned != slices.Contains(owned, item.ID) {
				t.Errorf("%s: product %v owned = %v", tc.name, item.ID, item.Owned)
			}
		}
		if !slices.Equal(got, tc.want) {
			t.Errorf("%s = %v, want %v (demo %v and inactive %v left out)", tc.name, got, tc.want, demoTop, inactiveTop)
		}
		if page.Total < len(tc.want) {
			t.Errorf("%s: total = %d, want at least %d", tc.name, page.Total, len(tc.want))
		}
	}

	ownedOnly := models.BirdieAndClaireProductFilter{Slots: []models.ProductSlot{models.SlotTop, models.SlotBottom}, OwnedOnly: true}
	page, err := service.ListBirdieAndClaireProducts(ctx, ownedOnly, cursorParams(t, 1, ""))
	if err != nil {
		t.Fatalf("list owned only: %v", err)
	}
	if page.Total != 1 {
		t.Errorf("owned only total = %d, want 1 (shoe %v not in the slots)", page.Total, ownedShoe)
	}
}

func insertTypedCatalogTop(t *testing.T, db *sql.DB, secondaryType *string, createdAt time.Time) uuid.UUID {
	t.Helper()

	var id uuid.UUID
	err := db.QueryRowContext(context.Background(), `
		INSERT INTO products (shopify_id, handle, title, slot, source, secondary_type, created_at)
		VALUES ($1, 'test-product', 'Test product', 'top', 'birdie_and_claire', $2, $3)
		RETURNING id
	`, rand.Int64(), secondaryType, createdAt).Scan(&id)
	if err != nil {
		t.Fatalf("insert product: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM products WHERE id = $1`, id) })
	return id
}

// The test products sit far in the future, so each filter's first page starts with them.
func TestBirdieAndClaireProductsListBySecondaryType(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	future := time.Now().AddDate(100, 0, 0)

	jacket := insertTypedCatalogTop(t, db, new("jacket"), future.Add(5*time.Hour))
	coat := insertTypedCatalogTop(t, db, new("coat"), future.Add(4*time.Hour))
	sweater := insertTypedCatalogTop(t, db, new("sweater"), future.Add(3*time.Hour))
	plainTop := insertTypedCatalogTop(t, db, new(""), future.Add(2*time.Hour))
	unlabeled := insertTypedCatalogTop(t, db, nil, future.Add(time.Hour))
	service := services.NewProductService(repository.New(db), &fakeEmbedder{})
	tops := []models.ProductSlot{models.SlotTop}
	jacketTypes := []models.TopSecondaryType{"blazer", "jacket", "coat", "poncho"}

	tests := []struct {
		name   string
		filter models.SecondaryTypeFilter
		want   []uuid.UUID
	}{
		{name: "jacket card", filter: models.SecondaryTypeFilter{SecondaryTypes: jacketTypes}, want: []uuid.UUID{jacket, coat}},
		// a plain top ('') and one not labeled yet (NULL) both stay on the Top card
		{name: "top card", filter: models.SecondaryTypeFilter{ExcludeSecondaryTypes: jacketTypes}, want: []uuid.UUID{sweater, plainTop, unlabeled}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			filter := models.BirdieAndClaireProductFilter{Slots: tops, SecondaryTypeFilter: test.filter}
			page, err := service.ListBirdieAndClaireProducts(ctx, filter, cursorParams(t, len(test.want), ""))
			if err != nil {
				t.Fatalf("list: %v", err)
			}
			got := make([]uuid.UUID, 0, len(page.Items))
			for _, item := range page.Items {
				got = append(got, item.ID)
			}
			if !slices.Equal(got, test.want) {
				t.Fatalf("tops = %v, want %v", got, test.want)
			}
		})
	}
}

func TestListBirdieAndClaireProductsValidatesSecondaryTypes(t *testing.T) {
	_, api := humatest.New(t, server.APIConfig(&config.Configuration{}))
	huma.Register(api, huma.Operation{
		OperationID: "list-catalog-probe",
		Method:      http.MethodGet,
		Path:        "/probe",
	}, func(_ context.Context, _ *controllers.ListBirdieAndClaireProductsInput) (*struct{}, error) {
		return nil, nil
	})

	tests := []struct {
		name       string
		query      string
		wantStatus int
	}{
		{name: "every top type", query: "?slot=top&secondary_type=cardigan&secondary_type=sweater&secondary_type=vest&secondary_type=blazer&secondary_type=jacket&secondary_type=coat&secondary_type=poncho", wantStatus: http.StatusNoContent},
		{name: "excluded types", query: "?slot=top&exclude_secondary_type=jacket&exclude_secondary_type=coat", wantStatus: http.StatusNoContent},
		{name: "unknown type", query: "?slot=top&secondary_type=hoodie", wantStatus: http.StatusUnprocessableEntity},
		{name: "another slot's type", query: "?slot=top&exclude_secondary_type=hat", wantStatus: http.StatusUnprocessableEntity},
		{name: "shoe slot with a type", query: "?slot=shoe&secondary_type=jacket", wantStatus: http.StatusUnprocessableEntity},
		{name: "top and shoe slots with an excluded type", query: "?slot=top&slot=shoe&exclude_secondary_type=jacket", wantStatus: http.StatusUnprocessableEntity},
		{name: "shoe slot without a type", query: "?slot=shoe", wantStatus: http.StatusNoContent},
		// the input's own Resolve has to decode the cursor, since huma then skips the embedded CursorParams
		{name: "bad cursor", query: "?slot=top&cursor=not-a-cursor", wantStatus: http.StatusBadRequest},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := api.Get("/probe" + test.query)
			if response.Code != test.wantStatus {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.wantStatus, response.Body)
			}
		})
	}
}

func ownedProductIDs(t *testing.T, db *sql.DB, userID uuid.UUID) []uuid.UUID {
	t.Helper()

	rows, err := db.QueryContext(context.Background(), `
		SELECT product_id FROM owned_products WHERE user_id = $1
	`, userID)
	if err != nil {
		t.Fatalf("list owned: %v", err)
	}
	defer func() { _ = rows.Close() }()
	ids := make([]uuid.UUID, 0)
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			t.Fatalf("scan owned: %v", err)
		}
		ids = append(ids, id)
	}
	slices.SortFunc(ids, func(a, b uuid.UUID) int { return strings.Compare(a.String(), b.String()) })
	return ids
}

func sortedIDs(ids ...uuid.UUID) []uuid.UUID {
	slices.SortFunc(ids, func(a, b uuid.UUID) int { return strings.Compare(a.String(), b.String()) })
	return ids
}

func TestUpdatePiecesAddsAndRemovesTogether(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	kept := insertTestProduct(t, db)
	removed := insertTestProduct(t, db)
	added := insertTestProduct(t, db)
	service := services.NewOwnedProductService(repository.New(db))

	if err := service.AddOwnedProducts(ctx, []uuid.UUID{kept, removed}); err != nil {
		t.Fatalf("add owned: %v", err)
	}
	notOwned := insertTestProduct(t, db)
	if err := service.UpdateOwnedProducts(ctx, []uuid.UUID{added, kept}, []uuid.UUID{removed, notOwned}); err != nil {
		t.Fatalf("update owned: %v", err)
	}
	if got, want := ownedProductIDs(t, db, userID), sortedIDs(kept, added); !slices.Equal(got, want) {
		t.Fatalf("owned = %v, want %v", got, want)
	}

	// An unknown added product fails the whole change, so the removal in it doesn't happen either.
	err := service.UpdateOwnedProducts(ctx, []uuid.UUID{uuid.New()}, []uuid.UUID{kept})
	if !errors.Is(err, errs.ErrConflict) {
		t.Fatalf("update with unknown product err = %v, want ErrConflict", err)
	}
	if got, want := ownedProductIDs(t, db, userID), sortedIDs(kept, added); !slices.Equal(got, want) {
		t.Fatalf("owned after failed update = %v, want %v unchanged", got, want)
	}
}

type updatePiecesProbeInput struct {
	controllers.UpdateOwnedProductsInput
}

func TestUpdatePiecesValidatesProductIDs(t *testing.T) {
	ids := newProductIDs(2)
	tests := []struct {
		name       string
		body       map[string]any
		wantStatus int
	}{
		{name: "add only", body: map[string]any{"add_product_ids": ids[:1], "remove_product_ids": []string{}}, wantStatus: http.StatusNoContent},
		{name: "remove only", body: map[string]any{"add_product_ids": []string{}, "remove_product_ids": ids[:1]}, wantStatus: http.StatusNoContent},
		{name: "nothing", body: map[string]any{"add_product_ids": []string{}, "remove_product_ids": []string{}}, wantStatus: http.StatusBadRequest},
		{name: "missing remove", body: map[string]any{"add_product_ids": ids[:1]}, wantStatus: http.StatusUnprocessableEntity},
		{name: "fifty one adds", body: map[string]any{"add_product_ids": newProductIDs(51), "remove_product_ids": []string{}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "same product in both", body: map[string]any{"add_product_ids": ids[:1], "remove_product_ids": ids[:1]}, wantStatus: http.StatusBadRequest},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			_, api := humatest.New(t, server.APIConfig(&config.Configuration{}))
			huma.Register(api, huma.Operation{
				OperationID: "update-pieces-probe",
				Method:      http.MethodPatch,
				Path:        "/probe",
			}, func(_ context.Context, _ *updatePiecesProbeInput) (*struct{}, error) {
				return nil, nil
			})
			response := api.Patch("/probe", test.body)
			if response.Code != test.wantStatus {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.wantStatus, response.Body)
			}
		})
	}
}
