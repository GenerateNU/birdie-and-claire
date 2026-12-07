package tests

import (
	"context"
	"net/http"
	"slices"
	"testing"
	"time"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/config"
	"birdie-and-claire/internal/controllers"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/server"
	"birdie-and-claire/internal/services"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"
	"github.com/google/uuid"
)

// Each Add is its own statement, so every list comes in the add order reversed.
func TestPiecesListByCategory(t *testing.T) {
	db := openTestDB(t)
	userID := insertTestUser(t, db)
	ctx := auth.WithUserID(context.Background(), userID)
	service := services.NewOwnedProductService(repository.New(db))
	now := time.Now()
	sweaters := "Sweaters"
	tunics := "Tunics"
	cardigan := "cardigan"
	birdieAndClaire := models.SourceBirdieAndClaire
	const active = true

	typedSweater := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, &sweaters, active, now)
	labeledSweater := insertTypedCatalogTop(t, db, &cardigan, now)
	untypedTop := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, nil, active, now)
	tunic := insertCatalogProduct(t, db, birdieAndClaire, models.SlotTop, &tunics, active, now)
	bottom := insertCatalogProduct(t, db, birdieAndClaire, models.SlotBottom, nil, active, now)
	jumpsuit := insertCatalogProduct(t, db, birdieAndClaire, models.SlotOnePiece, nil, active, now)
	accessory := insertCatalogProduct(t, db, birdieAndClaire, models.SlotAccessory, nil, active, now)
	shoe := insertCatalogProduct(t, db, birdieAndClaire, models.SlotShoe, nil, active, now)

	for _, productID := range []uuid.UUID{typedSweater, labeledSweater, untypedTop, tunic, bottom, jumpsuit, accessory, shoe} {
		if err := service.AddOwnedProducts(ctx, []uuid.UUID{productID}); err != nil {
			t.Fatalf("add %s: %v", productID, err)
		}
	}

	cases := []struct {
		name       string
		categories []models.ProductCategory
		want       []uuid.UUID
	}{
		{name: "tops", categories: []models.ProductCategory{models.CategoryTops}, want: []uuid.UUID{tunic, untypedTop}},
		{name: "sweaters", categories: []models.ProductCategory{models.CategorySweaters}, want: []uuid.UUID{labeledSweater, typedSweater}},
		{name: "bottoms", categories: []models.ProductCategory{models.CategoryBottoms}, want: []uuid.UUID{bottom}},
		{name: "jumpsuits", categories: []models.ProductCategory{models.CategoryJumpsuits}, want: []uuid.UUID{jumpsuit}},
		{name: "accessories", categories: []models.ProductCategory{models.CategoryAccessories}, want: []uuid.UUID{accessory}},
		{name: "shoes", categories: []models.ProductCategory{models.CategoryShoes}, want: []uuid.UUID{shoe}},
		{name: "sweaters or bottoms", categories: []models.ProductCategory{models.CategorySweaters, models.CategoryBottoms}, want: []uuid.UUID{bottom, labeledSweater, typedSweater}},
		{name: "every category", categories: models.ProductCategories, want: []uuid.UUID{shoe, accessory, jumpsuit, bottom, tunic, untypedTop, labeledSweater, typedSweater}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			page, err := service.ListOwnedProducts(ctx, tc.categories, cursorParams(t, 20, ""))
			if err != nil {
				t.Fatalf("list: %v", err)
			}
			if got := ownedIDs(page.Items); !slices.Equal(got, tc.want) {
				t.Errorf("pieces = %v, want %v", got, tc.want)
			}
		})
	}
}

// The category enum comes from ProductCategory's Schema rather than a tag, so only the real Huma pipeline checks it.
func TestListPiecesValidatesCategories(t *testing.T) {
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
		{name: "every category", query: "?category=tops&category=sweaters&category=bottoms&category=jumpsuits&category=accessories&category=shoes", wantStatus: http.StatusNoContent},
		{name: "unknown category", query: "?category=hats", wantStatus: http.StatusUnprocessableEntity},
		{name: "repeated", query: "?category=tops&category=tops", wantStatus: http.StatusUnprocessableEntity},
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
