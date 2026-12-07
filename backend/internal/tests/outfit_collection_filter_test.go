package tests

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/config"
	"birdie-and-claire/internal/controllers"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/server"
	"birdie-and-claire/internal/services"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"
	"github.com/google/uuid"
)

// The newest outfit sits in both collections, so it proves an outfit in two chosen collections comes back once, and
// the page size of 2 puts a page edge right after it.
func TestListOutfitsInAnyOfTheCollectionsPagesNewestFirstOnce(t *testing.T) {
	db := openTestDB(t)
	ownerID := insertTestUser(t, db)
	collections := repository.NewCollectionRepository(db)
	work := createCollection(t, collections, ownerID, "work")
	weekend := createCollection(t, collections, ownerID, "weekend")
	empty := createCollection(t, collections, ownerID, "empty")
	saved := insertSavedOutfits(t, db, ownerID, 5, -1)
	addedAt := time.Now()
	addToCollection(t, db, work.ID, saved.ids[0], addedAt)
	addToCollection(t, db, weekend.ID, saved.ids[0], addedAt)
	addToCollection(t, db, work.ID, saved.ids[2], addedAt)
	addToCollection(t, db, weekend.ID, saved.ids[3], addedAt)
	service := services.NewOutfitService(repository.New(db), "")
	ctx := auth.WithUserID(context.Background(), ownerID)

	cases := []struct {
		name          string
		collectionIDs []uuid.UUID
		want          []uuid.UUID
	}{
		{name: "one collection", collectionIDs: []uuid.UUID{work.ID}, want: []uuid.UUID{saved.ids[0], saved.ids[2]}},
		{name: "two collections", collectionIDs: []uuid.UUID{work.ID, weekend.ID}, want: []uuid.UUID{saved.ids[0], saved.ids[2], saved.ids[3]}},
		// The API rejects a repeated ID, but only as text, so the same ID in two letter cases gets here.
		{name: "one collection twice", collectionIDs: []uuid.UUID{work.ID, work.ID}, want: []uuid.UUID{saved.ids[0], saved.ids[2]}},
		{name: "an empty collection", collectionIDs: []uuid.UUID{empty.ID}, want: []uuid.UUID{}},
		{name: "no collection", collectionIDs: nil, want: saved.ids},
		{name: "an empty list", collectionIDs: []uuid.UUID{}, want: saved.ids},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := listEveryOutfit(ctx, t, service, tc.collectionIDs, len(tc.want)); !slices.Equal(got, tc.want) {
				t.Fatalf("outfits = %v, want %v", got, tc.want)
			}
		})
	}
}

// listEveryOutfit follows the cursor two outfits at a time, failing unless every page reports wantTotal.
func listEveryOutfit(ctx context.Context, t *testing.T, service services.OutfitService, collectionIDs []uuid.UUID, wantTotal int) []uuid.UUID {
	t.Helper()

	got := []uuid.UUID{}
	cursor := ""
	for {
		page, err := service.List(ctx, collectionIDs, cursorParams(t, 2, cursor))
		if err != nil {
			t.Fatalf("list: %v", err)
		}
		if page.Total != wantTotal {
			t.Fatalf("total = %d, want %d", page.Total, wantTotal)
		}
		for _, outfit := range page.Items {
			got = append(got, outfit.ID)
		}
		if !page.HasMore {
			return got
		}
		cursor = *page.NextCursor
	}
}

// A filter left on a deleted collection, or naming someone else's, narrows the list rather than failing it.
func TestListOutfitsInSomeoneElsesOrAMissingCollectionMatchesNothing(t *testing.T) {
	db := openTestDB(t)
	collections := repository.NewCollectionRepository(db)
	ownerID := insertTestUser(t, db)
	strangerID := insertTestUser(t, db)
	mine := createCollection(t, collections, ownerID, "mine")
	theirs := createCollection(t, collections, strangerID, "theirs")
	saved := insertSavedOutfits(t, db, ownerID, 2, -1)
	theirSaved := insertSavedOutfits(t, db, strangerID, 1, -1)
	addedAt := time.Now()
	addToCollection(t, db, mine.ID, saved.ids[1], addedAt)
	addToCollection(t, db, theirs.ID, theirSaved.ids[0], addedAt)
	service := services.NewOutfitService(repository.New(db), "")
	ctx := auth.WithUserID(context.Background(), ownerID)

	cases := []struct {
		name          string
		collectionIDs []uuid.UUID
		want          []uuid.UUID
	}{
		{name: "someone else's", collectionIDs: []uuid.UUID{theirs.ID}, want: []uuid.UUID{}},
		{name: "missing", collectionIDs: []uuid.UUID{uuid.New()}, want: []uuid.UUID{}},
		{name: "mine with a missing one", collectionIDs: []uuid.UUID{mine.ID, uuid.New()}, want: []uuid.UUID{saved.ids[1]}},
		{name: "mine with someone else's", collectionIDs: []uuid.UUID{mine.ID, theirs.ID}, want: []uuid.UUID{saved.ids[1]}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := listEveryOutfit(ctx, t, service, tc.collectionIDs, len(tc.want)); !slices.Equal(got, tc.want) {
				t.Fatalf("outfits = %v, want %v", got, tc.want)
			}
		})
	}
}

func TestListOutfitsValidatesCollectionIDs(t *testing.T) {
	_, api := humatest.New(t, server.APIConfig(&config.Configuration{}))
	huma.Register(api, huma.Operation{
		OperationID: "list-outfits-probe",
		Method:      http.MethodGet,
		Path:        "/probe",
	}, func(_ context.Context, _ *controllers.ListOutfitsInput) (*struct{}, error) {
		return nil, nil
	})

	id := uuid.NewString()
	repeated := func(count int) string {
		ids := make([]string, 0, count)
		for range count {
			ids = append(ids, uuid.NewString())
		}
		return "?collection_id=" + strings.Join(ids, "&collection_id=")
	}
	tests := []struct {
		name       string
		query      string
		wantStatus int
	}{
		{name: "none", query: "", wantStatus: http.StatusNoContent},
		{name: "two", query: repeated(2), wantStatus: http.StatusNoContent},
		{name: "a hundred", query: repeated(100), wantStatus: http.StatusNoContent},
		{name: "a hundred and one", query: repeated(101), wantStatus: http.StatusUnprocessableEntity},
		{name: "not a UUID", query: "?collection_id=nope", wantStatus: http.StatusUnprocessableEntity},
		{name: "repeated", query: "?collection_id=" + id + "&collection_id=" + id, wantStatus: http.StatusUnprocessableEntity},
		// uniqueItems compares the raw text, so the list query has to count each collection once itself.
		{name: "repeated in another case", query: "?collection_id=" + id + "&collection_id=" + strings.ToUpper(id), wantStatus: http.StatusNoContent},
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
