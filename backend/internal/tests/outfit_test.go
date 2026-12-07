package tests

import (
	"context"
	"database/sql"
	"math/rand/v2"
	"net/http"
	"slices"
	"strings"
	"testing"

	"birdie-and-claire/internal/config"
	"birdie-and-claire/internal/controllers"
	"birdie-and-claire/internal/database"
	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/server"
	"birdie-and-claire/internal/utils/pagination"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"
	"github.com/google/uuid"
)

const (
	productIDLower = "aaaaaaaa-1111-1111-1111-111111111111"
	productIDUpper = "AAAAAAAA-1111-1111-1111-111111111111"
	productIDOther = "bbbbbbbb-1111-1111-1111-111111111111"
)

type outfitProbeInput struct {
	controllers.CreateOutfitInput
}

type outfitProbeOutput struct {
	Body struct {
		NameLength        int      `json:"name_length"`
		DescriptionLength int      `json:"description_length"`
		Tags              []string `json:"tags" nullable:"false"`
		ProductCount      int      `json:"product_count"`
	}
}

// outfitProbe reports what CreateOutfitInput let through, via the real Huma pipeline,
// so struct-tag validation and Resolve both run without a database behind them.
func outfitProbe(t *testing.T) humatest.TestAPI {
	t.Helper()

	_, api := humatest.New(t, server.APIConfig(&config.Configuration{}))
	huma.Register(api, huma.Operation{
		OperationID: "outfit-probe",
		Method:      http.MethodPost,
		Path:        "/probe",
	}, func(_ context.Context, input *outfitProbeInput) (*outfitProbeOutput, error) {
		output := &outfitProbeOutput{}

		output.Body.NameLength = len(input.Body.Name)
		output.Body.DescriptionLength = len(input.Body.Description)
		output.Body.Tags = input.Body.Tags
		output.Body.ProductCount = len(input.Body.ProductIDs)

		return output, nil
	})

	return api
}

func createOutfitBody(name string, productIDs ...string) map[string]any {
	return map[string]any{"name": name, "product_ids": productIDs}
}

// Different casing parses to the same UUID, so this is still a duplicate.
func TestResolveRejectsCaseVariedDuplicateProductIDs(t *testing.T) {
	response := outfitProbe(t).Post("/probe", createOutfitBody("fit", productIDUpper, productIDLower))
	if response.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d: %s", response.Code, http.StatusBadRequest, response.Body)
	}
	if want := "duplicate product id"; !strings.Contains(response.Body.String(), want) {
		t.Fatalf("body = %s, want it to contain %s", response.Body, want)
	}
}

func TestProductIDUniqueness(t *testing.T) {
	tests := []struct {
		name       string
		productIDs []string
		want       int
		wantBody   string
	}{
		{name: "exact duplicate", productIDs: []string{productIDLower, productIDLower}, want: http.StatusBadRequest, wantBody: "duplicate product id"},
		{name: "two distinct ids", productIDs: []string{productIDLower, productIDOther}, want: http.StatusOK},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := outfitProbe(t).Post("/probe", createOutfitBody("fit", test.productIDs...))
			if response.Code != test.want {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.want, response.Body)
			}
			if !strings.Contains(response.Body.String(), test.wantBody) {
				t.Fatalf("body = %s, want it to contain %s", response.Body, test.wantBody)
			}
		})
	}
}

func TestOutfitNameBounds(t *testing.T) {
	tests := []struct {
		name       string
		outfitName string
		want       int
	}{
		{name: "empty", outfitName: "", want: http.StatusUnprocessableEntity},
		{name: "maximum 100 characters", outfitName: strings.Repeat("n", 100), want: http.StatusOK},
		// 200 bytes, but huma counts runes, so this is within the limit.
		{name: "maximum 100 multibyte characters", outfitName: strings.Repeat("é", 100), want: http.StatusOK},
		{name: "above maximum 101 characters", outfitName: strings.Repeat("n", 101), want: http.StatusUnprocessableEntity},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := outfitProbe(t).Post("/probe", createOutfitBody(test.outfitName, productIDLower))
			if response.Code != test.want {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.want, response.Body)
			}
		})
	}
}

func TestOutfitDescriptionBounds(t *testing.T) {
	tests := []struct {
		name        string
		description string
		want        int
	}{
		{name: "empty", description: "", want: http.StatusOK},
		{name: "maximum 500 characters", description: strings.Repeat("d", 500), want: http.StatusOK},
		{name: "maximum 500 multibyte characters", description: strings.Repeat("é", 500), want: http.StatusOK},
		{name: "above maximum 501 characters", description: strings.Repeat("d", 501), want: http.StatusUnprocessableEntity},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			body := createOutfitBody("fit", productIDLower)
			body["description"] = test.description
			response := outfitProbe(t).Post("/probe", body)
			if response.Code != test.want {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.want, response.Body)
			}
		})
	}
}

func TestOutfitTagValidation(t *testing.T) {
	tests := []struct {
		name     string
		tags     []string
		want     int
		wantBody string
	}{
		// Absent stays nil; the insert turns that into an empty array.
		{name: "no tags", tags: nil, want: http.StatusOK, wantBody: `"tags":null`},
		{name: "one character", tags: []string{"a"}, want: http.StatusOK},
		{name: "thirty characters", tags: []string{strings.Repeat("t", 30)}, want: http.StatusOK},
		{name: "thirty multibyte characters", tags: []string{strings.Repeat("é", 30)}, want: http.StatusOK},
		{name: "ten tags", tags: []string{"a", "b", "c", "d", "e", "f", "g", "h", "i", "j"}, want: http.StatusOK},
		{name: "trimmed", tags: []string{"  rainy "}, want: http.StatusOK, wantBody: `"tags":["rainy"]`},
		{name: "eleven tags", tags: []string{"a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k"}, want: http.StatusUnprocessableEntity, wantBody: "expected array length <= 10"},
		{name: "thirty-one characters", tags: []string{strings.Repeat("t", 31)}, want: http.StatusUnprocessableEntity, wantBody: "expected length <= 30"},
		{name: "empty", tags: []string{""}, want: http.StatusBadRequest, wantBody: "body.tags[0]"},
		{name: "only spaces", tags: []string{"   "}, want: http.StatusBadRequest, wantBody: "tag must not be blank"},
		{name: "same tag twice", tags: []string{"rain", "rain"}, want: http.StatusBadRequest, wantBody: "duplicate tag"},
		{name: "same tag in different case", tags: []string{"Rain", "rAIN"}, want: http.StatusBadRequest, wantBody: "duplicate tag"},
		{name: "same tag after trimming", tags: []string{"rain", " rain "}, want: http.StatusBadRequest, wantBody: "duplicate tag"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			body := createOutfitBody("fit", productIDLower)
			if test.tags != nil {
				body["tags"] = test.tags
			}
			response := outfitProbe(t).Post("/probe", body)
			if response.Code != test.want {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.want, response.Body)
			}
			if !strings.Contains(response.Body.String(), test.wantBody) {
				t.Fatalf("body = %s, want it to contain %s", response.Body, test.wantBody)
			}
		})
	}
}

// A key in another casing is not the field, so only the exact key is validated and decoded.
func TestOutfitIgnoresKeysInDifferentCasing(t *testing.T) {
	tests := []struct {
		name     string
		body     string
		wantBody string
	}{
		{name: "overlong NAME beside name", body: `{"name": "x", "NAME": "` + strings.Repeat("n", 200) + `", "product_ids": ["` + productIDLower + `"]}`, wantBody: `"name_length":1`},
		{name: "empty NAME beside name", body: `{"name": "x", "NAME": "", "product_ids": ["` + productIDLower + `"]}`, wantBody: `"name_length":1`},
		{name: "empty PRODUCT_IDS beside product_ids", body: `{"name": "x", "product_ids": ["` + productIDLower + `"], "PRODUCT_IDS": []}`, wantBody: `"product_count":1`},
		{name: "longer PRODUCT_IDS beside product_ids", body: `{"name": "x", "product_ids": ["` + productIDLower + `"], "PRODUCT_IDS": ["` + productIDOther + `", "` + productIDUpper + `"]}`, wantBody: `"product_count":1`},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := outfitProbe(t).Post("/probe", strings.NewReader(test.body))
			if response.Code != http.StatusOK {
				t.Fatalf("status = %d, want %d: %s", response.Code, http.StatusOK, response.Body)
			}
			if !strings.Contains(response.Body.String(), test.wantBody) {
				t.Fatalf("body = %s, want it to contain %s", response.Body, test.wantBody)
			}
		})
	}
}

// Huma validates and decodes the body in two passes, so a repeated key has to fail the decode instead of picking a winner.
func TestOutfitRejectsRepeatedKeys(t *testing.T) {
	tests := []struct {
		name string
		body string
	}{
		{name: "name", body: `{"name": "x", "name": "", "product_ids": ["` + productIDLower + `"]}`},
		{name: "product_ids", body: `{"name": "x", "product_ids": ["` + productIDLower + `"], "product_ids": []}`},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := outfitProbe(t).Post("/probe", strings.NewReader(test.body))
			if response.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d: %s", response.Code, http.StatusBadRequest, response.Body)
			}
			if !strings.Contains(response.Body.String(), "duplicate object member name") {
				t.Fatalf("body = %s, want it to name the duplicate key", response.Body)
			}
		})
	}
}

// openTestDB connects to DATABASE_URL, skipping the test when it is not set.
func openTestDB(t *testing.T) *sql.DB {
	t.Helper()

	cfg, err := config.LoadDatabase()
	if err != nil {
		t.Skip("DATABASE_URL not set")
	}
	db, err := database.Open(context.Background(), cfg)
	if err != nil {
		t.Fatalf("open database: %v", err)
	}
	t.Cleanup(func() { _ = db.Close() })
	return db
}

func insertTestProduct(t *testing.T, db *sql.DB) uuid.UUID {
	t.Helper()

	var id uuid.UUID
	err := db.QueryRowContext(context.Background(), `
		INSERT INTO products (shopify_id, handle, title, slot)
		VALUES ($1, 'test-product', 'Test product', 'top')
		RETURNING id
	`, rand.Int64()).Scan(&id)
	if err != nil {
		t.Fatalf("insert product: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM products WHERE id = $1`, id) })
	return id
}

func insertTestUser(t *testing.T, db *sql.DB) uuid.UUID {
	t.Helper()

	id := uuid.New()
	if _, err := db.ExecContext(context.Background(), `INSERT INTO users (id, first_name) VALUES ($1, 'Test')`, id); err != nil {
		t.Fatalf("insert user: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM users WHERE id = $1`, id) })
	return id
}

// Saving an outfit for a caller with no users row relies on the outfits.user_id foreign key to return 404.
func TestCreateOutfitWithoutAccountIsNotFound(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()

	// No products, so the user foreign key is the only one that can fail.
	params := models.CreateOutfitParams{Name: "fit", ProductIDs: []uuid.UUID{}}
	_, _, err := repository.NewOutfitRepository(db).Create(ctx, params, uuid.New())
	if got := statusOf(t, errs.ToHuma(ctx, err)); got != http.StatusNotFound {
		t.Fatalf("status = %d, want %d: %v", got, http.StatusNotFound, err)
	}
}

// With a real product in the request, each foreign key still maps to its own client error.
func TestCreateOutfitForeignKeyViolations(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	productID := insertTestProduct(t, db)

	tests := []struct {
		name       string
		userID     uuid.UUID
		productIDs []uuid.UUID
		want       int
	}{
		{name: "unknown user", userID: uuid.New(), productIDs: []uuid.UUID{productID}, want: http.StatusNotFound},
		{name: "unknown product", userID: insertTestUser(t, db), productIDs: []uuid.UUID{productID, uuid.New()}, want: http.StatusConflict},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			params := models.CreateOutfitParams{Name: "fit", ProductIDs: test.productIDs}
			_, _, err := repository.NewOutfitRepository(db).Create(ctx, params, test.userID)
			if got := statusOf(t, errs.ToHuma(ctx, err)); got != test.want {
				t.Fatalf("status = %d, want %d: %v", got, test.want, err)
			}
		})
	}
}

func TestOutfitDescriptionAndTagsRoundTrip(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	outfits := repository.NewOutfitRepository(db)
	productID := insertTestProduct(t, db)
	userID := insertTestUser(t, db)

	tests := []struct {
		name            string
		description     string
		tags            []string
		wantDescription string
		wantTags        []string
	}{
		{name: "both set", description: "Rainy day brunch", tags: []string{"rain", "casual"}, wantDescription: "Rainy day brunch", wantTags: []string{"rain", "casual"}},
		{name: "neither set", wantDescription: "", wantTags: []string{}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			params := models.CreateOutfitParams{Name: "fit", Description: test.description, Tags: test.tags, ProductIDs: []uuid.UUID{productID}}
			created, _, err := outfits.Create(ctx, params, userID)
			if err != nil {
				t.Fatalf("create outfit: %v", err)
			}
			t.Cleanup(func() {
				_, _ = db.Exec(`DELETE FROM outfit_products WHERE outfit_id = $1`, created.ID)
				_, _ = db.Exec(`DELETE FROM outfits WHERE id = $1`, created.ID)
			})

			got, _, err := outfits.GetByID(ctx, created.ID, userID)
			if err != nil {
				t.Fatalf("get outfit: %v", err)
			}
			wantDescriptionAndTags(t, "create", created, test.wantDescription, test.wantTags)
			wantDescriptionAndTags(t, "get", got, test.wantDescription, test.wantTags)

			listed, _, err := outfits.List(ctx, userID, nil, pagination.CursorParams{Limit: 50})
			if err != nil {
				t.Fatalf("list outfits: %v", err)
			}
			listedIndex := slices.IndexFunc(listed, func(outfit models.OutfitResponse) bool { return outfit.ID == created.ID })
			if listedIndex < 0 {
				t.Fatalf("list outfits: %s missing", created.ID)
			}
			wantDescriptionAndTags(t, "list", listed[listedIndex].Outfit, test.wantDescription, test.wantTags)
		})
	}
}

// wantDescriptionAndTags also fails on nil tags, since the API promises an array.
func wantDescriptionAndTags(t *testing.T, source string, outfit models.Outfit, description string, tags []string) {
	t.Helper()

	if outfit.Description != description || outfit.Tags == nil || !slices.Equal(outfit.Tags, tags) {
		t.Fatalf("%s: description = %q, tags = %#v, want %q, %#v", source, outfit.Description, outfit.Tags, description, tags)
	}
}

// Each outfit product carries its lowest-position image, or null when it has none.
func TestOutfitProductsCarryFirstImage(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	withImages := insertTestProduct(t, db)
	withoutImages := insertTestProduct(t, db)

	for _, image := range []struct {
		url      string
		position int
	}{{"https://example.com/second.png", 2}, {"https://example.com/first.png", 1}} {
		_, err := db.ExecContext(ctx, `
			INSERT INTO product_images (shopify_id, product_id, url, position)
			VALUES ($1, $2, $3, $4)
		`, rand.Int64(), withImages, image.url, image.position)
		if err != nil {
			t.Fatalf("insert product image: %v", err)
		}
	}

	outfits := repository.NewOutfitRepository(db)
	params := models.CreateOutfitParams{Name: "fit", ProductIDs: []uuid.UUID{withImages, withoutImages}}
	created, _, err := outfits.Create(ctx, params, insertTestUser(t, db))
	if err != nil {
		t.Fatalf("create outfit: %v", err)
	}
	t.Cleanup(func() {
		_, _ = db.Exec(`DELETE FROM outfit_products WHERE outfit_id = $1`, created.ID)
		_, _ = db.Exec(`DELETE FROM outfits WHERE id = $1`, created.ID)
	})

	_, products, err := outfits.GetByID(ctx, created.ID, created.UserID)
	if err != nil {
		t.Fatalf("get outfit: %v", err)
	}
	imageURLs := map[uuid.UUID]*string{}
	for _, product := range products {
		imageURLs[product.ID] = product.ImageURL
	}
	if got := imageURLs[withImages]; got == nil || *got != "https://example.com/first.png" {
		t.Fatalf("image_url = %v, want https://example.com/first.png", got)
	}
	if got := imageURLs[withoutImages]; got != nil {
		t.Fatalf("image_url = %q, want null", *got)
	}
}

// Every query that returns a product returns its secondary type, null for an untyped one.
func TestProductReadsReturnTheSecondaryType(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	hat := insertSlotProduct(t, db, testProduct{slot: models.SlotAccessory, secondaryType: new("hat"), embedding: productEmbedding(0)})
	unlabeled := insertSlotProduct(t, db, testProduct{slot: models.SlotAccessory, embedding: productEmbedding(0.1)})
	labeledUntyped := insertSlotProduct(t, db, testProduct{slot: models.SlotAccessory, secondaryType: new(""), embedding: productEmbedding(0.2)})
	outfits := repository.NewOutfitRepository(db)
	created, createdProducts, err := outfits.Create(ctx, models.CreateOutfitParams{Name: "fit", ProductIDs: []uuid.UUID{hat, unlabeled, labeledUntyped}}, insertTestUser(t, db))
	if err != nil {
		t.Fatalf("create outfit: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM outfits WHERE id = $1`, created.ID) })
	if err := outfits.Share(ctx, created.ID, created.UserID); err != nil {
		t.Fatalf("share outfit: %v", err)
	}

	reads := map[string][]models.ProductResponse{"Create": createdProducts}
	_, reads["GetByID"], err = outfits.GetByID(ctx, created.ID, created.UserID)
	if err != nil {
		t.Fatalf("GetByID: %v", err)
	}
	_, _, reads["GetShared"], err = outfits.GetShared(ctx, created.ID)
	if err != nil {
		t.Fatalf("GetShared: %v", err)
	}
	listed, _, err := outfits.List(ctx, created.UserID, nil, pagination.CursorParams{Limit: 1})
	if err != nil || len(listed) == 0 {
		t.Fatalf("List: %d outfits, %v", len(listed), err)
	}
	reads["List"] = listed[0].Products
	byID, err := outfits.ListByIDs(ctx, []uuid.UUID{created.ID})
	if err != nil || len(byID) != 1 {
		t.Fatalf("ListByIDs: %d outfits, %v", len(byID), err)
	}
	reads["ListByIDs"] = byID[0].Products
	page, err := repository.NewProductRepository(db).ListUnownedProducts(ctx, insertTestUser(t, db), pagination.CursorParams{Limit: 3})
	if err != nil {
		t.Fatalf("ListUnownedProducts: %v", err)
	}
	reads["ListUnownedProducts"] = page.Items
	similar, err := repository.NewProductRepository(db).FindSimilar(ctx, repository.FindSimilarParams{
		Embedding: productEmbedding(0), Slot: models.SlotAccessory, Limit: everyProduct,
	})
	if err != nil {
		t.Fatalf("FindSimilar: %v", err)
	}
	for _, scored := range similar {
		reads["FindSimilar"] = append(reads["FindSimilar"], scored.Product)
	}

	for read, products := range reads {
		checkSecondaryTypes(t, read, products, hat, unlabeled, labeledUntyped)
	}
}

// checkSecondaryTypes checks that one read returns hat's type and null for both products with no type: NULL and an
// empty string mean the same to a client.
func checkSecondaryTypes(t *testing.T, read string, products []models.ProductResponse, hat, unlabeled, labeledUntyped uuid.UUID) {
	t.Helper()

	types := map[uuid.UUID]*models.ProductSecondaryType{}
	for _, product := range products {
		types[product.ID] = product.SecondaryType
	}
	if got, found := types[hat]; !found || got == nil || *got != "hat" {
		t.Errorf("%s: hat's secondary_type = %v (found %v), want hat", read, got, found)
	}
	for name, id := range map[string]uuid.UUID{"unlabeled": unlabeled, "labeled untyped": labeledUntyped} {
		if got, found := types[id]; !found || got != nil {
			t.Errorf("%s: %s product's secondary_type = %v (found %v), want null", read, name, got, found)
		}
	}
}

// Outfit products come back head to toe, whatever order they were saved in.
func TestOutfitProductsListHeadToToe(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	accessory := insertSlotProduct(t, db, testProduct{slot: models.SlotAccessory})
	shoe := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe})
	bottom := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom})
	top := insertSlotProduct(t, db, testProduct{slot: models.SlotTop})
	onePiece := insertSlotProduct(t, db, testProduct{slot: models.SlotOnePiece})

	outfits := repository.NewOutfitRepository(db)
	params := models.CreateOutfitParams{Name: "fit", ProductIDs: []uuid.UUID{accessory, shoe, onePiece, bottom, top}}
	created, createdProducts, err := outfits.Create(ctx, params, insertTestUser(t, db))
	if err != nil {
		t.Fatalf("create outfit: %v", err)
	}
	t.Cleanup(func() {
		_, _ = db.Exec(`DELETE FROM outfit_products WHERE outfit_id = $1`, created.ID)
		_, _ = db.Exec(`DELETE FROM outfits WHERE id = $1`, created.ID)
	})
	_, fetchedProducts, err := outfits.GetByID(ctx, created.ID, created.UserID)
	if err != nil {
		t.Fatalf("get outfit: %v", err)
	}

	want := []uuid.UUID{top, onePiece, bottom, shoe, accessory}
	for name, products := range map[string][]models.ProductResponse{"create": createdProducts, "get": fetchedProducts} {
		got := make([]uuid.UUID, 0, len(products))
		for _, product := range products {
			got = append(got, product.ID)
		}
		if !slices.Equal(got, want) {
			t.Fatalf("%s: product order = %v, want %v", name, got, want)
		}
	}
}
