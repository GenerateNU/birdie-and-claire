package tests

import (
	"cmp"
	"context"
	"database/sql"
	"math"
	"math/rand/v2"
	"slices"
	"testing"

	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"

	"github.com/google/uuid"
	"github.com/pgvector/pgvector-go"
)

const (
	embeddingSize = 512
	// more than any test inserts, so a limit never hides a row
	findSimilarLimit = 10
)

// queryEmbedding points along the first axis; productEmbedding(lean) tilts away from it, so a larger lean is further.
var queryEmbedding = productEmbedding(0)

func productEmbedding(lean float32) []float32 {
	embedding := make([]float32, embeddingSize)
	embedding[0] = 1
	embedding[1] = lean
	return embedding
}

type testProduct struct {
	id         uuid.UUID
	slot       models.ProductSlot
	tags       []string
	attributes *models.ProductAttributes
	// nil stores NULL
	secondaryType *string
	embedding     []float32
	// empty stores demo, the column's old default
	source models.ProductSource
}

func insertSlotProduct(t *testing.T, db *sql.DB, product testProduct) uuid.UUID {
	t.Helper()

	if product.id == uuid.Nil {
		product.id = uuid.New()
	}
	if product.tags == nil {
		product.tags = []string{}
	}
	if product.source == "" {
		product.source = models.SourceDemo
	}
	var embedding any
	if product.embedding != nil {
		embedding = pgvector.NewVector(product.embedding)
	}
	_, err := db.ExecContext(context.Background(), `
		INSERT INTO products (id, shopify_id, handle, title, slot, tags, attributes, secondary_type, embedding, source)
		VALUES ($1, $2, 'test-product', 'Test product', $3, $4, $5, $6, $7, $8)
	`, product.id, rand.Int64(), product.slot, product.tags, product.attributes, product.secondaryType, embedding, product.source)
	if err != nil {
		t.Fatalf("insert product: %v", err)
	}
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM products WHERE id = $1`, product.id) })
	return product.id
}

// findSimilarIDs searches the top slot and keeps only ownIDs, since seeded products can share the slot.
// Seeded embeddings sit far from queryEmbedding, so they rank after every test row and never push one past the limit.
func findSimilarIDs(t *testing.T, db *sql.DB, ownIDs []uuid.UUID, excludeTags, niceTags []string) []uuid.UUID {
	t.Helper()
	return findSimilarIDsWithTypePicks(t, db, ownIDs, excludeTags, niceTags, nil)
}

func findSimilarIDsWithTypePicks(t *testing.T, db *sql.DB, ownIDs []uuid.UUID, excludeTags, niceTags, typePicks []string) []uuid.UUID {
	t.Helper()

	products, err := repository.NewProductRepository(db).FindSimilar(context.Background(), repository.FindSimilarParams{
		Embedding: queryEmbedding, Slot: models.SlotTop, ExcludeTags: excludeTags, NiceTags: niceTags, TypePicks: typePicks, Limit: findSimilarLimit,
	})
	if err != nil {
		t.Fatalf("FindSimilar: %v", err)
	}
	var ids []uuid.UUID
	for _, scored := range products {
		if slices.Contains(ownIDs, scored.Product.ID) {
			ids = append(ids, scored.Product.ID)
		}
	}
	return ids
}

func TestFindSimilarFiltersBySlot(t *testing.T) {
	db := openTestDB(t)

	inSlot := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	otherSlot := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom, embedding: productEmbedding(0.1)})
	noEmbedding := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: nil})
	ownIDs := []uuid.UUID{inSlot, otherSlot, noEmbedding}

	if got := findSimilarIDs(t, db, ownIDs, nil, nil); !slices.Equal(got, []uuid.UUID{inSlot}) {
		t.Errorf("got %v, want only %v: another slot and a NULL embedding are excluded", got, inSlot)
	}
}

func TestFindSimilarExcludesTags(t *testing.T) {
	db := openTestDB(t)

	plain := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"linen"}, embedding: productEmbedding(0.1)})
	white := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"linen", "white"}, embedding: productEmbedding(0.2)})
	ownIDs := []uuid.UUID{plain, white}

	if got := findSimilarIDs(t, db, ownIDs, []string{"white"}, nil); !slices.Equal(got, []uuid.UUID{plain}) {
		t.Errorf("excluding white: got %v, want only %v", got, plain)
	}
	for name, excludeTags := range map[string][]string{"nil": nil, "empty": {}} {
		if got := findSimilarIDs(t, db, ownIDs, excludeTags, nil); !slices.Equal(got, []uuid.UUID{plain, white}) {
			t.Errorf("%s exclude tags: got %v, want both rows nearest first", name, got)
		}
	}
}

func TestFindSimilarNiceTagsReorder(t *testing.T) {
	db := openTestDB(t)

	// cosine distances of about 0.005 and 0.014, a gap smaller than one tag's bonus
	near := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"linen"}, embedding: productEmbedding(0.1)})
	far := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"pastel"}, embedding: productEmbedding(0.17)})
	ownIDs := []uuid.UUID{near, far}

	if got := findSimilarIDs(t, db, ownIDs, nil, nil); !slices.Equal(got, []uuid.UUID{near, far}) {
		t.Errorf("without nice tags: got %v, want nearest first", got)
	}
	if got := findSimilarIDs(t, db, ownIDs, nil, []string{"pastel"}); !slices.Equal(got, []uuid.UUID{far, near}) {
		t.Errorf("with nice tag pastel: got %v, want the pastel row first", got)
	}
}

func TestFindSimilarReturnsEachScore(t *testing.T) {
	db := openTestDB(t)

	id := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"pastel"}, embedding: productEmbedding(0.1)})

	plainScore, products := findSimilarScore(t, db, id, nil)
	// with no tags or picks, the score is the plain cosine distance, so it does not depend on the bonus weights
	if want := 1 - 1/math.Sqrt(1+0.1*0.1); math.Abs(plainScore-want) > 1e-6 {
		t.Errorf("score without nice tags = %v, want the cosine distance %v", plainScore, want)
	}
	if !slices.IsSortedFunc(products, func(a, b repository.ScoredProduct) int { return cmp.Compare(a.Score, b.Score) }) {
		t.Error("scores are not in ascending order")
	}
	if taggedScore, _ := findSimilarScore(t, db, id, []string{"pastel"}); taggedScore >= plainScore {
		t.Errorf("score with nice tag pastel = %v, want it below the plain distance %v", taggedScore, plainScore)
	}
}

// findSimilarScore returns id's score from a FindSimilar call with niceTags, and everything that call returned.
func findSimilarScore(t *testing.T, db *sql.DB, id uuid.UUID, niceTags []string) (float64, []repository.ScoredProduct) {
	t.Helper()
	products, err := repository.NewProductRepository(db).FindSimilar(context.Background(), repository.FindSimilarParams{
		Embedding: queryEmbedding, Slot: models.SlotTop, NiceTags: niceTags, Limit: findSimilarLimit,
	})
	if err != nil {
		t.Fatalf("FindSimilar: %v", err)
	}
	index := slices.IndexFunc(products, func(scored repository.ScoredProduct) bool { return scored.Product.ID == id })
	if index == -1 {
		t.Fatalf("FindSimilar left out %v", id)
	}
	return products[index].Score, products
}

func TestFindSimilarBreaksTiesByID(t *testing.T) {
	db := openTestDB(t)

	// the fixed first group orders the two ids; [24:] keeps a fresh uuid's last 12 hex digits so reruns never collide
	lowID := uuid.MustParse("00000000-0000-4000-8000-" + uuid.NewString()[24:])
	highID := uuid.MustParse("ffffffff-0000-4000-8000-" + uuid.NewString()[24:])
	// inserted high first, so insertion order alone would return it first
	insertSlotProduct(t, db, testProduct{id: highID, slot: models.SlotTop, embedding: productEmbedding(0.1)})
	insertSlotProduct(t, db, testProduct{id: lowID, slot: models.SlotTop, embedding: productEmbedding(0.1)})
	ownIDs := []uuid.UUID{lowID, highID}

	if got := findSimilarIDs(t, db, ownIDs, nil, nil); !slices.Equal(got, []uuid.UUID{lowID, highID}) {
		t.Errorf("got %v, want the lower id first on a tie", got)
	}
}

func TestFindSimilarMatchesStoredTagsCaseInsensitively(t *testing.T) {
	db := openTestDB(t)

	// cosine distances of about 0.005 and 0.014, a gap smaller than one tag's bonus
	near := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"Linen"}, embedding: productEmbedding(0.1)})
	sage := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"Sage"}, embedding: productEmbedding(0.17)})
	white := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"White"}, embedding: productEmbedding(0.2)})
	ownIDs := []uuid.UUID{near, sage, white}

	if got := findSimilarIDs(t, db, ownIDs, nil, nil); !slices.Equal(got, []uuid.UUID{near, sage, white}) {
		t.Errorf("nil lists: got %v, want every row nearest first", got)
	}
	if got := findSimilarIDs(t, db, ownIDs, []string{"white"}, nil); !slices.Equal(got, []uuid.UUID{near, sage}) {
		t.Errorf("excluding white: got %v, want the stored White row left out", got)
	}
	if got := findSimilarIDs(t, db, ownIDs, nil, []string{"sage"}); !slices.Equal(got, []uuid.UUID{sage, near, white}) {
		t.Errorf("nice tag sage: got %v, want the stored Sage row first", got)
	}
}

func TestFindSimilarExcludesProductIDs(t *testing.T) {
	db := openTestDB(t)

	kept := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	excluded := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.2)})

	products, err := repository.NewProductRepository(db).FindSimilar(context.Background(), repository.FindSimilarParams{
		Embedding: queryEmbedding, Slot: models.SlotTop, ExcludeProductIDs: []uuid.UUID{excluded}, Limit: findSimilarLimit,
	})
	if err != nil {
		t.Fatalf("FindSimilar: %v", err)
	}
	var got []uuid.UUID
	for _, scored := range products {
		if slices.Contains([]uuid.UUID{kept, excluded}, scored.Product.ID) {
			got = append(got, scored.Product.ID)
		}
	}
	if want := []uuid.UUID{kept}; !slices.Equal(got, want) {
		t.Fatalf("own products returned = %v, want %v", got, want)
	}
}

// labeledTop stores every unset tag list as [], the way the catalog sync writes them.
func labeledTop(neckline string, tags models.ProductTags) *models.ProductAttributes {
	for _, list := range []*[]string{&tags.Colors, &tags.Formality, &tags.Occasions, &tags.Season, &tags.Pattern, &tags.Fabric, &tags.Fit} {
		if *list == nil {
			*list = []string{}
		}
	}
	return &models.ProductAttributes{ProductTarget: "women", NecklineType: &neckline, Tags: tags}
}

func TestFindSimilarRewardsAPickedType(t *testing.T) {
	db := openTestDB(t)

	// cosine distances of about 0.005 and 0.03, a gap smaller than the type pick bonus
	near := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, attributes: labeledTop("low", models.ProductTags{}), embedding: productEmbedding(0.1)})
	far := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, attributes: labeledTop("modest", models.ProductTags{}), embedding: productEmbedding(0.25)})
	unlabeled := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.2)})
	ownIDs := []uuid.UUID{near, far, unlabeled}

	if got := findSimilarIDsWithTypePicks(t, db, ownIDs, nil, nil, nil); !slices.Equal(got, []uuid.UUID{near, unlabeled, far}) {
		t.Errorf("without type picks: got %v, want nearest first", got)
	}
	if got := findSimilarIDsWithTypePicks(t, db, ownIDs, nil, nil, []string{"modest"}); !slices.Equal(got, []uuid.UUID{far, near, unlabeled}) {
		t.Errorf("picking modest: got %v, want the modest top first and the unlabeled one kept", got)
	}
}

func TestFindSimilarRanksABirdieAndClairePieceAboveANearlyAsCloseBasic(t *testing.T) {
	db := openTestDB(t)

	// cosine distances of about 0.005 and 0.02, a gap smaller than the basic penalty
	basic := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, source: models.SourceBasic, embedding: productEmbedding(0.1)})
	birdieAndClaire := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, source: models.SourceBirdieAndClaire, embedding: productEmbedding(0.2)})

	if got := findSimilarIDs(t, db, []uuid.UUID{basic, birdieAndClaire}, nil, nil); !slices.Equal(got, []uuid.UUID{birdieAndClaire, basic}) {
		t.Errorf("got %v, want the Birdie & Claire piece first", got)
	}
}

func TestFindSimilarRanksAClearlyCloserBasicFirst(t *testing.T) {
	db := openTestDB(t)

	// cosine distances of about 0.005 and 0.07, a gap larger than the basic penalty
	basic := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, source: models.SourceBasic, embedding: productEmbedding(0.1)})
	birdieAndClaire := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, source: models.SourceBirdieAndClaire, embedding: productEmbedding(0.4)})

	if got := findSimilarIDs(t, db, []uuid.UUID{basic, birdieAndClaire}, nil, nil); !slices.Equal(got, []uuid.UUID{basic, birdieAndClaire}) {
		t.Errorf("got %v, want the basic first", got)
	}
}

func TestFindSimilarTypePickOffsetsTheBasicPenalty(t *testing.T) {
	db := openTestDB(t)

	// cosine distances of about 0.005 and 0.01; the pick's bonus equals the penalty, so distance alone decides
	basic := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, source: models.SourceBasic, attributes: labeledTop("modest", models.ProductTags{}), embedding: productEmbedding(0.1)})
	birdieAndClaire := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, source: models.SourceBirdieAndClaire, embedding: productEmbedding(0.15)})
	ownIDs := []uuid.UUID{basic, birdieAndClaire}

	if got := findSimilarIDsWithTypePicks(t, db, ownIDs, nil, nil, nil); !slices.Equal(got, []uuid.UUID{birdieAndClaire, basic}) {
		t.Errorf("without type picks: got %v, want the Birdie & Claire piece first", got)
	}
	if got := findSimilarIDsWithTypePicks(t, db, ownIDs, nil, nil, []string{"modest"}); !slices.Equal(got, []uuid.UUID{basic, birdieAndClaire}) {
		t.Errorf("picking modest: got %v, want the closer basic first", got)
	}
}

func TestFindSimilarIgnoresShoeAndBottomTypePicks(t *testing.T) {
	db := openTestDB(t)

	sneakers, heels := "sneakers", "heels"
	pants, skirt := "pants", "skirt"
	// nil lists encode as JSON null, which the tag lateral can't unnest, so every list is empty instead
	tags := models.ProductTags{Colors: []string{}, Formality: []string{}, Occasions: []string{}, Season: []string{}, Pattern: []string{}, Fabric: []string{}, Fit: []string{}}
	cases := []struct {
		slot      models.ProductSlot
		near, far models.ProductAttributes
		pick      string
	}{
		{models.SlotShoe, models.ProductAttributes{ProductTarget: "women", ShoeType: &sneakers, Tags: tags}, models.ProductAttributes{ProductTarget: "women", ShoeType: &heels, Tags: tags}, heels},
		{models.SlotBottom, models.ProductAttributes{ProductTarget: "women", BottomType: &pants, Tags: tags}, models.ProductAttributes{ProductTarget: "women", BottomType: &skirt, Tags: tags}, skirt},
	}
	for _, slotCase := range cases {
		// cosine distances of about 0.005 and 0.03, so a positive weight above that gap would put the picked type first
		near := insertSlotProduct(t, db, testProduct{slot: slotCase.slot, attributes: &slotCase.near, embedding: productEmbedding(0.1)})
		far := insertSlotProduct(t, db, testProduct{slot: slotCase.slot, attributes: &slotCase.far, embedding: productEmbedding(0.25)})
		unlabeled := insertSlotProduct(t, db, testProduct{slot: slotCase.slot, embedding: productEmbedding(0.2)})
		ownIDs := []uuid.UUID{near, far, unlabeled}

		// a positive typePickBonus needs re-measuring first; see docs/Style_Preferences_Design.md
		without := findSimilarSlotIDs(t, db, ownIDs, repository.FindSimilarParams{Slot: slotCase.slot})
		with := findSimilarSlotIDs(t, db, ownIDs, repository.FindSimilarParams{Slot: slotCase.slot, TypePicks: []string{slotCase.pick}})
		if !slices.Equal(without, []uuid.UUID{near, unlabeled, far}) || !slices.Equal(with, without) {
			t.Errorf("%s: without picks %v, picking %s %v, want both nearest first", slotCase.slot, without, slotCase.pick, with)
		}
	}
}

// findSimilarSlotIDs ranks the whole slot from queryEmbedding, since the basics share the shoe and bottom slots, and
// keeps only ownIDs.
func findSimilarSlotIDs(t *testing.T, db *sql.DB, ownIDs []uuid.UUID, params repository.FindSimilarParams) []uuid.UUID {
	t.Helper()

	params.Embedding, params.Limit = queryEmbedding, wholeSlot
	products, err := repository.NewProductRepository(db).FindSimilar(context.Background(), params)
	if err != nil {
		t.Fatalf("FindSimilar %s: %v", params.Slot, err)
	}
	var ids []uuid.UUID
	for _, scored := range products {
		if slices.Contains(ownIDs, scored.Product.ID) {
			ids = append(ids, scored.Product.ID)
		}
	}
	return ids
}

func TestFindSimilarExcludesALabeledType(t *testing.T) {
	db := openTestDB(t)

	heels, flats, pants, skirt := "heels", "flats", "pants", "skirt"
	// nil lists encode as JSON null, which the tag lateral can't unnest, so every list is empty instead
	tags := models.ProductTags{Colors: []string{}, Formality: []string{}, Occasions: []string{}, Season: []string{}, Pattern: []string{}, Fabric: []string{}, Fit: []string{}}
	pumps := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe,
		attributes: &models.ProductAttributes{ProductTarget: "women", ShoeType: &heels, Tags: tags}, embedding: productEmbedding(0.1)})
	loafers := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe,
		attributes: &models.ProductAttributes{ProductTarget: "women", ShoeType: &flats, Tags: tags}, embedding: productEmbedding(0.15)})
	unlabeledShoe := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe, embedding: productEmbedding(0.2)})
	shoes := []uuid.UUID{pumps, loafers, unlabeledShoe}
	trousers := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom,
		attributes: &models.ProductAttributes{ProductTarget: "women", BottomType: &pants, Tags: tags}, embedding: productEmbedding(0.1)})
	miniSkirt := insertSlotProduct(t, db, testProduct{slot: models.SlotBottom,
		attributes: &models.ProductAttributes{ProductTarget: "women", BottomType: &skirt, Tags: tags}, embedding: productEmbedding(0.15)})
	bottoms := []uuid.UUID{trousers, miniSkirt}

	if got := findSimilarSlotIDs(t, db, shoes, repository.FindSimilarParams{Slot: models.SlotShoe, ExcludeTags: []string{"heels"}}); !slices.Equal(got, []uuid.UUID{loafers, unlabeledShoe}) {
		t.Errorf("shoes excluding heels: got %v, want the flats and the unlabeled shoe", got)
	}
	if got := findSimilarSlotIDs(t, db, shoes, repository.FindSimilarParams{Slot: models.SlotShoe, ExcludeTags: []string{"boots"}}); !slices.Equal(got, shoes) {
		t.Errorf("shoes excluding boots: got %v, want every shoe, since none is boots", got)
	}
	if got := findSimilarSlotIDs(t, db, bottoms, repository.FindSimilarParams{Slot: models.SlotBottom, ExcludeTags: []string{"heels"}}); !slices.Equal(got, bottoms) {
		t.Errorf("bottoms excluding heels: got %v, want every bottom", got)
	}
}

func TestFindSimilarExcludedTypeBeatsTheSameNiceTag(t *testing.T) {
	db := openTestDB(t)

	heels, flats := "heels", "flats"
	tags := models.ProductTags{Colors: []string{}, Formality: []string{}, Occasions: []string{}, Season: []string{}, Pattern: []string{}, Fabric: []string{}, Fit: []string{}}
	// the flats sit further away, so only the nice tag's bonus can put them first
	pumps := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe,
		attributes: &models.ProductAttributes{ProductTarget: "women", ShoeType: &heels, Tags: tags}, embedding: productEmbedding(0.1)})
	loafers := insertSlotProduct(t, db, testProduct{slot: models.SlotShoe,
		attributes: &models.ProductAttributes{ProductTarget: "women", ShoeType: &flats, Tags: tags}, embedding: productEmbedding(0.17)})
	ownIDs := []uuid.UUID{pumps, loafers}

	if got := findSimilarSlotIDs(t, db, ownIDs, repository.FindSimilarParams{Slot: models.SlotShoe, ExcludeTags: []string{"heels"}, NiceTags: []string{"heels"}}); !slices.Equal(got, []uuid.UUID{loafers}) {
		t.Errorf("heels on both lists: got %v, want only the flats", got)
	}
	if got := findSimilarSlotIDs(t, db, ownIDs, repository.FindSimilarParams{Slot: models.SlotShoe, NiceTags: []string{"flats"}}); !slices.Equal(got, []uuid.UUID{loafers, pumps}) {
		t.Errorf("with nice tag flats: got %v, want the flats first", got)
	}
}

func TestFindSimilarMatchesLabeledTags(t *testing.T) {
	db := openTestDB(t)

	near := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, attributes: labeledTop("low", models.ProductTags{Pattern: []string{"floral"}}), embedding: productEmbedding(0.1)})
	far := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, attributes: labeledTop("low", models.ProductTags{Occasions: []string{"date_night"}}), embedding: productEmbedding(0.17)})
	ownIDs := []uuid.UUID{near, far}

	if got := findSimilarIDs(t, db, ownIDs, nil, []string{"date_night"}); !slices.Equal(got, []uuid.UUID{far, near}) {
		t.Errorf("with nice tag date_night: got %v, want the date_night row first", got)
	}
	if got := findSimilarIDs(t, db, ownIDs, []string{"floral"}, nil); !slices.Equal(got, []uuid.UUID{far}) {
		t.Errorf("excluding floral: got %v, want only %v", got, far)
	}
}

func TestFindSimilarCountsATagOnBothListsOnce(t *testing.T) {
	db := openTestDB(t)

	// cosine distances of about 0.005 and 0.03: one tag's bonus does not close the gap, two would
	near := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, embedding: productEmbedding(0.1)})
	far := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"Knit"},
		attributes: labeledTop("low", models.ProductTags{Fabric: []string{"knit"}}), embedding: productEmbedding(0.25)})
	ownIDs := []uuid.UUID{near, far}

	if got := findSimilarIDs(t, db, ownIDs, nil, []string{"knit"}); !slices.Equal(got, []uuid.UUID{near, far}) {
		t.Errorf("with nice tag knit: got %v, want the nearer row still first", got)
	}
}

func TestFindSimilarNeverExcludesALabeledColor(t *testing.T) {
	db := openTestDB(t)

	// sold in white and black, so a shopper who rules out white can still buy it
	offeredInWhite := insertSlotProduct(t, db, testProduct{slot: models.SlotTop,
		attributes: labeledTop("high", models.ProductTags{Colors: []string{"white", "black"}}), embedding: productEmbedding(0.1)})
	storeTaggedWhite := insertSlotProduct(t, db, testProduct{slot: models.SlotTop, tags: []string{"White"}, embedding: productEmbedding(0.2)})
	ownIDs := []uuid.UUID{offeredInWhite, storeTaggedWhite}

	if got := findSimilarIDs(t, db, ownIDs, []string{"white"}, nil); !slices.Equal(got, []uuid.UUID{offeredInWhite}) {
		t.Errorf("excluding white: got %v, want only the product that is also sold in black", got)
	}
	if got := findSimilarIDs(t, db, []uuid.UUID{offeredInWhite}, nil, []string{"black"}); !slices.Equal(got, []uuid.UUID{offeredInWhite}) {
		t.Errorf("with nice tag black: got %v, want the labeled color to still match", got)
	}
}

// The schema names the slot lists one by one, so it has to list exactly what every slot can hold, and null.
func TestSecondaryTypeEnumMatchesTheSlotLists(t *testing.T) {
	var enum []string
	hasNull := false
	for _, value := range models.ProductSecondaryType("").Schema(nil).Enum {
		if value == nil {
			hasNull = true
			continue
		}
		enum = append(enum, value.(string))
	}
	var lists []string
	for _, slot := range []models.ProductSlot{models.SlotTop, models.SlotBottom, models.SlotAccessory, models.SlotShoe, models.SlotOnePiece} {
		lists = append(lists, models.SecondaryTypesForSlot(slot)...)
	}
	slices.Sort(enum)
	slices.Sort(lists)
	if !hasNull || !slices.Equal(enum, lists) {
		t.Fatalf("enum = %v with null %v, want the slot lists %v and null", enum, hasNull, lists)
	}
}

func TestFindActiveBirdieAndClaireProductsKeepsActiveStoreProductsInRequestOrder(t *testing.T) {
	db := openTestDB(t)
	first, _ := insertCartProduct(t, db, models.SourceBirdieAndClaire, true)
	second, _ := insertCartProduct(t, db, models.SourceBirdieAndClaire, true)
	inactive, _ := insertCartProduct(t, db, models.SourceBirdieAndClaire, false)
	basic, _ := insertCartProduct(t, db, models.SourceBasic, true)

	got, err := repository.NewProductRepository(db).FindActiveBirdieAndClaireProducts(context.Background(),
		[]uuid.UUID{second, inactive, basic, uuid.New(), first})
	if err != nil {
		t.Fatalf("FindActiveBirdieAndClaireProducts: %v", err)
	}

	gotIDs := make([]uuid.UUID, 0, len(got))
	for _, product := range got {
		gotIDs = append(gotIDs, product.ID)
	}
	if !slices.Equal(gotIDs, []uuid.UUID{second, first}) {
		t.Errorf("found %v, want the two active store products in request order %v", gotIDs, []uuid.UUID{second, first})
	}
}
