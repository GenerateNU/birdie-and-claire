package tests

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"os"
	"slices"
	"strings"
	"testing"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/services"

	"github.com/google/uuid"
)

// wholeSlot is a limit above any slot's size, so a request ranks every product in the slot.
const wholeSlot = 10_000

type slotEvalRequest struct {
	Name            string                             `json:"name"`
	FittingProducts map[models.ProductSlot][]uuid.UUID `json:"fitting_products"`
}

// TestSlotSuggestionsEval measures where slot suggestions rank hand-picked fitting products, against a random order of
// the slot. For each occasion in the eval fixture it leaves out the bottom or the shoe, builds the outfit from the first
// fitting product of every other slot, ranks the whole left-out slot, and logs the fitting products' average rank. A
// random order's average is (size + 1) / 2 whatever the fitting count, so lower than that is better than chance.
//
// Only bottoms and shoes are left out because the fixture's tops and accessories are demo products, which
// 20261113014045_add_product_source.sql deactivated, so suggestions can't return them; as outfit pieces they still
// have embeddings. The rank is used rather than hits in the top 12 because those slots hold about 15 products, so a top
// 12 holds nearly everything. It only logs: the fixture is small, so the numbers show a direction, not a pass mark. It
// skips without the demo products.
func TestSlotSuggestionsEval(t *testing.T) {
	db := openTestDB(t)
	requests := readSlotEvalFixture(t)
	heldOutSlots := []models.ProductSlot{models.SlotBottom, models.SlotShoe}
	skipWithoutFixtureProducts(t, db, requests, heldOutSlots)
	service := newSuggestionService(db)

	var report strings.Builder
	fmt.Fprintf(&report, "\n%-24s %-10s %7s %9s %7s\n", "occasion", "slot", "fitting", "avg rank", "random")
	rankSums := make(map[models.ProductSlot]int, len(heldOutSlots))
	fittingCounts := make(map[models.ProductSlot]int, len(heldOutSlots))
	slotSizes := make(map[models.ProductSlot]int, len(heldOutSlots))
	cases := 0
	for _, request := range requests {
		for _, heldOut := range heldOutSlots {
			fitting := request.FittingProducts[heldOut]
			if len(fitting) == 0 {
				continue
			}
			rankSum, slotSize := rankFittingProducts(t, db, service, request, heldOut)
			rankSums[heldOut] += rankSum
			fittingCounts[heldOut] += len(fitting)
			slotSizes[heldOut] = slotSize
			cases++
			fmt.Fprintf(&report, "%-24s %-10s %7d %9.2f %7.2f\n", request.Name, heldOut, len(fitting),
				float64(rankSum)/float64(len(fitting)), randomAverageRank(slotSize))
		}
	}

	fmt.Fprintf(&report, "\n%-10s %7s %7s %9s %7s\n", "total", "in slot", "fitting", "avg rank", "random")
	for _, slot := range heldOutSlots {
		fmt.Fprintf(&report, "%-10s %7d %7d %9.2f %7.2f\n", slot, slotSizes[slot], fittingCounts[slot],
			float64(rankSums[slot])/float64(fittingCounts[slot]), randomAverageRank(slotSizes[slot]))
	}
	fmt.Fprintf(&report, "over %d cases\n", cases)
	t.Log(report.String())
}

func readSlotEvalFixture(t *testing.T) []slotEvalRequest {
	t.Helper()

	raw, err := os.ReadFile("testdata/style_preferences_eval.json")
	if err != nil {
		t.Fatalf("read fixture: %v", err)
	}
	var fixture struct {
		Requests []slotEvalRequest `json:"requests"`
	}
	if err := json.Unmarshal(raw, &fixture); err != nil {
		t.Fatalf("parse fixture: %v", err)
	}
	return fixture.Requests
}

// skipWithoutFixtureProducts skips unless every fixture product is in the database with an embedding, as it is after
// the demo seed, and every one the eval ranks is active. CI's database has no demo products.
func skipWithoutFixtureProducts(t *testing.T, db *sql.DB, requests []slotEvalRequest, heldOutSlots []models.ProductSlot) {
	t.Helper()

	var fixtureIDs []uuid.UUID
	for _, request := range requests {
		for _, ids := range request.FittingProducts {
			fixtureIDs = append(fixtureIDs, ids...)
		}
	}
	slices.SortFunc(fixtureIDs, func(a, b uuid.UUID) int { return strings.Compare(a.String(), b.String()) })
	fixtureIDs = slices.Compact(fixtureIDs)

	rankedSlots := make([]string, 0, len(heldOutSlots))
	for _, slot := range heldOutSlots {
		rankedSlots = append(rankedSlots, string(slot))
	}
	var usableCount int
	if err := db.QueryRowContext(context.Background(), `
		SELECT count(*) FROM products
		WHERE id = ANY($1) AND embedding IS NOT NULL AND (active OR slot::text <> ALL($2))
	`, fixtureIDs, rankedSlots).Scan(&usableCount); err != nil {
		t.Fatalf("count fixture products: %v", err)
	}
	if usableCount < len(fixtureIDs) {
		t.Skipf("%d of the fixture's %d products are usable; seed the demo products", usableCount, len(fixtureIDs))
	}
}

// rankFittingProducts saves an outfit of the first fitting product of every slot but heldOut and ranks all of heldOut
// for it. It returns the sum of the 1-based ranks of heldOut's fitting products, and how many products it ranked.
func rankFittingProducts(t *testing.T, db *sql.DB, service services.OutfitService, request slotEvalRequest, heldOut models.ProductSlot) (rankSum, slotSize int) {
	t.Helper()

	var pieces []uuid.UUID
	for _, slot := range models.ProductSlots {
		if slot != heldOut && len(request.FittingProducts[slot]) > 0 {
			pieces = append(pieces, request.FittingProducts[slot][0])
		}
	}
	outfitID, ownerID := insertSuggestionOutfit(t, db, pieces...)

	ranked, err := service.SuggestForSlot(auth.WithUserID(context.Background(), ownerID), outfitID, models.SuggestForSlotParams{Slot: heldOut, Limit: wholeSlot})
	if err != nil {
		t.Fatalf("%s, %s: SuggestForSlot: %v", request.Name, heldOut, err)
	}
	for _, id := range request.FittingProducts[heldOut] {
		index := slices.IndexFunc(ranked, func(product models.ProductResponse) bool { return product.ID == id })
		if index < 0 {
			t.Fatalf("%s, %s: fitting product %s is not in the ranked slot", request.Name, heldOut, id)
		}
		rankSum += index + 1
	}
	return rankSum, len(ranked)
}

func randomAverageRank(slotSize int) float64 {
	return float64(slotSize+1) / 2
}
