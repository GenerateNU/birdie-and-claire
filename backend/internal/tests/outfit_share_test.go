package tests

import (
	"context"
	"database/sql"
	"net/http"
	"slices"
	"testing"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/services"

	"github.com/google/uuid"
)

// insertTestOutfit saves a private one-product outfit owned by a new user and returns both IDs.
func insertTestOutfit(t *testing.T, db *sql.DB) (outfitID uuid.UUID, ownerID uuid.UUID) {
	t.Helper()

	ownerID = insertTestUser(t, db)
	return insertTestOutfitFor(t, db, ownerID), ownerID
}

// insertTestOutfitFor saves a private one-product outfit owned by ownerID and returns its ID.
func insertTestOutfitFor(t *testing.T, db *sql.DB, ownerID uuid.UUID) uuid.UUID {
	t.Helper()

	params := models.CreateOutfitParams{Name: "fit", ProductIDs: []uuid.UUID{insertTestProduct(t, db)}}
	outfit, _, err := repository.NewOutfitRepository(db).Create(context.Background(), params, ownerID)
	if err != nil {
		t.Fatalf("create outfit: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM outfits WHERE id = $1`, outfit.ID) })
	return outfit.ID
}

func wantNotFound(t *testing.T, err error) {
	t.Helper()

	if got := statusOf(t, errs.ToHuma(context.Background(), err)); got != http.StatusNotFound {
		t.Fatalf("status = %d, want %d: %v", got, http.StatusNotFound, err)
	}
}

// Someone else's outfit and a missing one both look like 404, so IDs reveal nothing.
func TestNonOwnerAndMissingOutfitReturnNotFound(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := repository.NewOutfitRepository(db)
	outfitID, ownerID := insertTestOutfit(t, db)
	strangerID := insertTestUser(t, db)

	if _, _, err := repo.GetByID(ctx, outfitID, ownerID); err != nil {
		t.Fatalf("owner GetByID: %v", err)
	}

	tests := []struct {
		name     string
		outfitID uuid.UUID
		userID   uuid.UUID
	}{
		{name: "not the owner", outfitID: outfitID, userID: strangerID},
		{name: "nonexistent outfit", outfitID: uuid.New(), userID: ownerID},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			_, _, err := repo.GetByID(ctx, test.outfitID, test.userID)
			wantNotFound(t, err)
			wantNotFound(t, repo.Share(ctx, test.outfitID, test.userID))
			wantNotFound(t, repo.Unshare(ctx, test.outfitID, test.userID))
		})
	}

	// A stranger's failed share must not have shared it.
	_, _, _, err := repo.GetShared(ctx, outfitID)
	wantNotFound(t, err)
}

func TestSharedOutfitIsReadableOnlyWhileShared(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := repository.NewOutfitRepository(db)
	outfitID, ownerID := insertTestOutfit(t, db)

	_, _, _, err := repo.GetShared(ctx, outfitID)
	wantNotFound(t, err)

	if err := repo.Share(ctx, outfitID, ownerID); err != nil {
		t.Fatalf("share: %v", err)
	}
	outfit, ownerName, products, err := repo.GetShared(ctx, outfitID)
	if err != nil {
		t.Fatalf("get shared outfit: %v", err)
	}
	if outfit.ID != outfitID || ownerName == "" || len(products) != 1 {
		t.Fatalf("got outfit %s with %d products, want %s with 1", outfit.ID, len(products), outfitID)
	}

	if err := repo.Unshare(ctx, outfitID, ownerID); err != nil {
		t.Fatalf("unshare: %v", err)
	}
	_, _, _, err = repo.GetShared(ctx, outfitID)
	wantNotFound(t, err)

	_, _, _, err = repo.GetShared(ctx, uuid.New())
	wantNotFound(t, err)
}

func TestSharedOutfitShowsDescriptionAndTags(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := repository.NewOutfitRepository(db)
	outfitID, ownerID := insertTestOutfit(t, db)
	description := "Rainy day brunch"
	if _, _, err := repo.Update(ctx, outfitID, models.UpdateOutfitParams{Description: &description, Tags: []string{"rain", "casual"}}, ownerID); err != nil {
		t.Fatalf("update: %v", err)
	}
	if err := repo.Share(ctx, outfitID, ownerID); err != nil {
		t.Fatalf("share: %v", err)
	}

	shared, err := services.NewOutfitService(repository.New(db), "").GetShared(ctx, outfitID)
	if err != nil {
		t.Fatalf("get shared outfit: %v", err)
	}
	if shared.Description != description || !slices.Equal(shared.Tags, []string{"rain", "casual"}) {
		t.Fatalf("description = %q, tags = %v, want %q, [rain casual]", shared.Description, shared.Tags, description)
	}
}

func TestShareLinksToFrontendPageAndCreditsOwner(t *testing.T) {
	db := openTestDB(t)
	outfitID, ownerID := insertTestOutfit(t, db)
	if _, err := db.Exec(`UPDATE users SET first_name = 'Mary Ann', last_name = 'Smith' WHERE id = $1`, ownerID); err != nil {
		t.Fatalf("name owner: %v", err)
	}
	service := services.NewOutfitService(repository.New(db), "")

	shared, err := service.Share(auth.WithUserID(context.Background(), ownerID), outfitID)
	if err != nil {
		t.Fatalf("share: %v", err)
	}
	if want := "/o/" + outfitID.String(); shared.URL != want {
		t.Fatalf("share url = %q, want %q", shared.URL, want)
	}

	outfit, err := service.GetShared(context.Background(), outfitID)
	if err != nil {
		t.Fatalf("get shared outfit: %v", err)
	}
	if outfit.OwnerID != ownerID || outfit.OwnerName != "Mary Ann Smith" {
		t.Fatalf("owner = %s %q, want %s %q", outfit.OwnerID, outfit.OwnerName, ownerID, "Mary Ann Smith")
	}

	if _, err := db.Exec(`UPDATE users SET last_name = '' WHERE id = $1`, ownerID); err != nil {
		t.Fatalf("clear last name: %v", err)
	}
	outfit, err = service.GetShared(context.Background(), outfitID)
	if err != nil {
		t.Fatalf("get shared outfit: %v", err)
	}
	if outfit.OwnerName != "Mary Ann" {
		t.Fatalf("owner name without a last name = %q, want %q", outfit.OwnerName, "Mary Ann")
	}
}

func TestReshareKeepsSharedAt(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := repository.NewOutfitRepository(db)
	outfitID, ownerID := insertTestOutfit(t, db)

	if err := repo.Share(ctx, outfitID, ownerID); err != nil {
		t.Fatalf("first share: %v", err)
	}
	first, _, err := repo.GetByID(ctx, outfitID, ownerID)
	if err != nil {
		t.Fatalf("get after first share: %v", err)
	}
	if first.SharedAt == nil {
		t.Fatal("shared_at is null after share")
	}

	if err := repo.Share(ctx, outfitID, ownerID); err != nil {
		t.Fatalf("second share: %v", err)
	}
	second, _, err := repo.GetByID(ctx, outfitID, ownerID)
	if err != nil {
		t.Fatalf("get after second share: %v", err)
	}
	if second.SharedAt == nil || !second.SharedAt.Equal(*first.SharedAt) {
		t.Fatalf("shared_at = %v after re-share, want %v", second.SharedAt, first.SharedAt)
	}
}

// A retried unshare on an outfit that is already private still succeeds.
func TestUnsharePrivateOutfitSucceeds(t *testing.T) {
	db := openTestDB(t)
	outfitID, ownerID := insertTestOutfit(t, db)

	if err := repository.NewOutfitRepository(db).Unshare(context.Background(), outfitID, ownerID); err != nil {
		t.Fatalf("unshare private outfit: %v", err)
	}
}
