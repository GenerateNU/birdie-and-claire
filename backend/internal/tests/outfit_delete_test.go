package tests

import (
	"context"
	"testing"

	"birdie-and-claire/internal/repository"

	"github.com/google/uuid"
)

func TestDeleteOutfitRemovesItsProductsThenRepeatIsNotFound(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := repository.NewOutfitRepository(db)
	outfitID, ownerID := insertTestOutfit(t, db)

	if err := repo.Delete(ctx, outfitID, ownerID); err != nil {
		t.Fatalf("delete: %v", err)
	}

	_, _, err := repo.GetByID(ctx, outfitID, ownerID)
	wantNotFound(t, err)
	var leftover int
	if err := db.QueryRowContext(ctx, `SELECT count(*) FROM outfit_products WHERE outfit_id = $1`, outfitID).Scan(&leftover); err != nil {
		t.Fatalf("count outfit_products rows: %v", err)
	}
	if leftover != 0 {
		t.Fatalf("%d outfit_products rows left after delete, want 0", leftover)
	}

	wantNotFound(t, repo.Delete(ctx, outfitID, ownerID))
}

// Someone else's outfit and a missing one both look like 404, and neither delete touches the outfit.
func TestDeleteNonOwnerAndMissingOutfitReturnNotFound(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := repository.NewOutfitRepository(db)
	outfitID, ownerID := insertTestOutfit(t, db)

	tests := []struct {
		name     string
		outfitID uuid.UUID
		userID   uuid.UUID
	}{
		{name: "not the owner", outfitID: outfitID, userID: insertTestUser(t, db)},
		{name: "nonexistent outfit", outfitID: uuid.New(), userID: ownerID},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			wantNotFound(t, repo.Delete(ctx, test.outfitID, test.userID))
		})
	}

	if _, products, err := repo.GetByID(ctx, outfitID, ownerID); err != nil || len(products) != 1 {
		t.Fatalf("owner GetByID after failed deletes: %d products, err %v; want 1 product", len(products), err)
	}
}
