package tests

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/config"
	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/llm"
	"birdie-and-claire/internal/llm/llmtest"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/server"
	"birdie-and-claire/internal/server/routers"
	"birdie-and-claire/internal/services"
	"birdie-and-claire/internal/types"

	"github.com/danielgtaylor/huma/v2/humatest"
	"github.com/google/uuid"
)

// mirrors productsPerSlot, which is unexported in services
const productsPerSlot = 3

const expandedAllSlots = `{"slots":{"top":"pastel blouse","bottom":"linen skirt","one_piece":"floral midi dress","accessory":"straw hat","shoe":"tan sandals"},` +
	`"exclude_tags":["white"],"nice_tags":["pastel"]}`

var summerWedding = models.RecommendationRequest{Occasion: "summer wedding"}

// fakeEmbedder returns embedding when set, and otherwise a vector whose first value is len(phrase), which tells apart
// phrases of different lengths.
type fakeEmbedder struct {
	err       error
	embedding []float32

	mu      sync.Mutex
	phrases []string
}

func (e *fakeEmbedder) EmbedText(_ context.Context, text string) ([]float32, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.phrases = append(e.phrases, text)
	if e.err != nil {
		return nil, e.err
	}
	if e.embedding != nil {
		return e.embedding, nil
	}
	return []float32{float32(len(text))}, nil
}

func (e *fakeEmbedder) EmbedImage(context.Context, string) ([]float32, error) {
	return nil, errors.New("not used")
}

func (e *fakeEmbedder) Warm(context.Context) error { return nil }

type findSimilarCall struct {
	embedding   []float32
	slot        models.ProductSlot
	excludeTags []string
	niceTags    []string
	typePicks   []string
	// set only on a top search under an included jacket
	excludeSecondaryTypes []models.TopSecondaryType
	// nil on every recommender search, which keeps every secondary type
	sameSecondaryTypeAs *uuid.UUID
	limit               int
}

type fakeRank struct {
	source models.ProductSource
	score  float64
}

// fakeProducts answers FindSimilar with limit products titled "<slot> <rank>", or counts[slot] of them when set. Each
// product scores scores[slot] when set, and otherwise 0, except a one-piece's 1, so outfits keep their top and bottom
// unless a test says otherwise. ranks[slot], when set, gives that slot's products one by one instead. A search for
// Birdie & Claire products only is answered with birdieAndClaireScores[slot], one product titled
// "<slot> birdie and claire", or none when it is unset, and is not recorded in calls. FindActiveBirdieAndClaireProducts
// answers from active.
type fakeProducts struct {
	repository.ProductRepository
	err                   error
	counts                map[models.ProductSlot]int
	scores                map[models.ProductSlot]float64
	ranks                 map[models.ProductSlot][]fakeRank
	birdieAndClaireScores map[models.ProductSlot]float64
	active                []models.ProductResponse

	mu    sync.Mutex
	calls []findSimilarCall
}

func (p *fakeProducts) FindSimilar(_ context.Context, params repository.FindSimilarParams) ([]repository.ScoredProduct, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if params.Source != nil {
		score, ok := p.birdieAndClaireScores[params.Slot]
		if !ok || *params.Source != models.SourceBirdieAndClaire {
			return nil, nil
		}
		product := models.ProductResponse{Product: models.Product{ID: uuid.New(), Title: fmt.Sprintf("%s birdie and claire", params.Slot),
			Slot: params.Slot, Source: models.SourceBirdieAndClaire, Tags: []string{}}}
		return []repository.ScoredProduct{{Product: product, Score: score}}, nil
	}
	p.calls = append(p.calls, findSimilarCall{embedding: params.Embedding, slot: params.Slot, excludeTags: params.ExcludeTags,
		niceTags: params.NiceTags, typePicks: params.TypePicks, sameSecondaryTypeAs: params.SameSecondaryTypeAs,
		excludeSecondaryTypes: params.ExcludeSecondaryTypes, limit: params.Limit})
	slot, limit := params.Slot, params.Limit
	if p.err != nil {
		return nil, p.err
	}
	ranks, ok := p.ranks[slot]
	if !ok {
		count, ok := p.counts[slot]
		if !ok {
			count = limit
		}
		score, ok := p.scores[slot]
		if !ok && slot == models.SlotOnePiece {
			score = 1
		}
		ranks = make([]fakeRank, count)
		for rank := range ranks {
			ranks[rank].score = score
		}
	}
	products := make([]repository.ScoredProduct, 0, len(ranks))
	for rank, fake := range ranks {
		title := fmt.Sprintf("%s %d", slot, rank+1)
		product := models.ProductResponse{Product: models.Product{ID: uuid.New(), Title: title, Slot: slot, Source: fake.source, Tags: []string{}}}
		products = append(products, repository.ScoredProduct{Product: product, Score: fake.score})
	}
	return products, nil
}

func (p *fakeProducts) FindActiveBirdieAndClaireProducts(_ context.Context, productIDs []uuid.UUID) ([]models.ProductResponse, error) {
	found := make([]models.ProductResponse, 0, len(productIDs))
	for _, id := range productIDs {
		index := slices.IndexFunc(p.active, func(product models.ProductResponse) bool { return product.ID == id })
		if index >= 0 {
			found = append(found, p.active[index])
		}
	}
	return found, nil
}

func (p *fakeProducts) callsBySlot() map[models.ProductSlot]findSimilarCall {
	p.mu.Lock()
	defer p.mu.Unlock()
	bySlot := make(map[models.ProductSlot]findSimilarCall, len(p.calls))
	for _, call := range p.calls {
		bySlot[call.slot] = call
	}
	return bySlot
}

// fakeUsers answers GetByID with user, or with err when it is set, and records the ID it was asked for.
type fakeUsers struct {
	repository.UserRepository
	user models.User
	err  error

	requestedID uuid.UUID
}

func (u *fakeUsers) GetByID(_ context.Context, id uuid.UUID) (models.User, error) {
	u.requestedID = id
	if u.err != nil {
		return models.User{}, u.err
	}
	return u.user, nil
}

func newRecommendationService(answer string, emb *fakeEmbedder, products *fakeProducts) services.RecommendationService {
	return services.NewRecommendationService(&repository.Repository{Product: products, User: &fakeUsers{}}, &llmtest.Fake{Text: answer}, emb)
}

// outfitTitles writes "" for a slot the outfit leaves out. Without included products an outfit has at most one
// accessory.
func outfitTitles(outfit models.RecommendedOutfit) []string {
	var accessory *models.ProductResponse
	if len(outfit.Accessories) > 0 {
		accessory = &outfit.Accessories[0]
	}
	var titles []string
	for _, product := range []*models.ProductResponse{outfit.Top, outfit.Bottom, outfit.OnePiece, accessory, outfit.Shoe} {
		if product == nil {
			titles = append(titles, "")
			continue
		}
		titles = append(titles, product.Title)
	}
	return titles
}

var emptyCatalog = map[models.ProductSlot]int{models.SlotTop: 0, models.SlotBottom: 0, models.SlotOnePiece: 0, models.SlotAccessory: 0, models.SlotShoe: 0}

func TestRecommendSearchesEverySlot(t *testing.T) {
	emb := &fakeEmbedder{}
	products := &fakeProducts{}

	if _, err := newRecommendationService(expandedAllSlots, emb, products).RecommendProducts(context.Background(), summerWedding); err != nil {
		t.Fatalf("Recommend: %v", err)
	}

	slices.Sort(emb.phrases)
	if !slices.Equal(emb.phrases, []string{"floral midi dress", "linen skirt", "pastel blouse", "straw hat", "tan sandals"}) {
		t.Errorf("embedded %q, want each slot phrase once", emb.phrases)
	}

	calls := products.callsBySlot()
	if len(calls) != 5 {
		t.Fatalf("searched slots %v, want top, bottom, one_piece, accessory, and shoe", calls)
	}
	shoe := calls["shoe"]
	if shoe.embedding[0] != float32(len("tan sandals")) {
		t.Errorf("shoe searched with embedding %v, want the shoe phrase's", shoe.embedding)
	}
	if !slices.Equal(shoe.excludeTags, []string{"white"}) || !slices.Equal(shoe.niceTags, []string{"pastel"}) || shoe.limit != productsPerSlot {
		t.Errorf("shoe call = %+v, want the expanded tags and a limit of %d", shoe, productsPerSlot)
	}
	for slot, call := range calls {
		if call.sameSecondaryTypeAs != nil {
			t.Errorf("%s search matched a secondary type, want every secondary type searched", slot)
		}
	}
}

func TestRecommendBuildsEachOutfitFromOneRank(t *testing.T) {
	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, &fakeProducts{}).RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if len(response.Outfits) != productsPerSlot {
		t.Fatalf("got %d outfits, want %d", len(response.Outfits), productsPerSlot)
	}
	for i, outfit := range response.Outfits {
		rank := i + 1
		want := []string{fmt.Sprintf("top %d", rank), fmt.Sprintf("bottom %d", rank), "", fmt.Sprintf("accessory %d", rank), fmt.Sprintf("shoe %d", rank)}
		if got := outfitTitles(outfit); !slices.Equal(got, want) {
			t.Errorf("outfit %d = %q, want %q", i, got, want)
		}
	}
}

func TestRecommendReturnsAsManyOutfitsAsTheLongestSlot(t *testing.T) {
	tests := []struct {
		name   string
		counts map[models.ProductSlot]int
		want   int
	}{
		{name: "one shoe", counts: map[models.ProductSlot]int{models.SlotShoe: 1}, want: productsPerSlot},
		{name: "every slot short", counts: map[models.ProductSlot]int{models.SlotTop: 2, models.SlotBottom: 1, models.SlotOnePiece: 0, models.SlotAccessory: 1, models.SlotShoe: 0}, want: 2},
		{name: "nothing matched", counts: emptyCatalog, want: 0},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			products := &fakeProducts{counts: tt.counts}
			response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), summerWedding)
			if err != nil {
				t.Fatalf("Recommend: %v", err)
			}
			if response.Outfits == nil || len(response.Outfits) != tt.want {
				t.Errorf("Outfits = %#v, want a non-nil list of %d", response.Outfits, tt.want)
			}
		})
	}
}

func TestRecommendLeavesOutASlotThatRanOut(t *testing.T) {
	products := &fakeProducts{counts: map[models.ProductSlot]int{models.SlotBottom: 1, models.SlotOnePiece: 0, models.SlotShoe: 0}}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	want := [][]string{
		{"top 1", "bottom 1", "", "accessory 1", ""},
		{"top 2", "", "", "accessory 2", ""},
		{"top 3", "", "", "accessory 3", ""},
	}
	if len(response.Outfits) != len(want) {
		t.Fatalf("got %d outfits, want %d", len(response.Outfits), len(want))
	}
	for i, outfit := range response.Outfits {
		if got := outfitTitles(outfit); !slices.Equal(got, want[i]) {
			t.Errorf("outfit %d = %q, want %q", i, got, want[i])
		}
	}
}

func TestRecommendRejectsABlankSlotPhrase(t *testing.T) {
	for _, blank := range []string{`""`, `"   "`} {
		t.Run(blank, func(t *testing.T) {
			model := &llmtest.Fake{Text: strings.Replace(expandedAllSlots, `"tan sandals"`, blank, 1)}
			emb := &fakeEmbedder{}
			service := services.NewRecommendationService(&repository.Repository{Product: &fakeProducts{}, User: &fakeUsers{}}, model, emb)

			_, err := service.RecommendProducts(context.Background(), summerWedding)
			if !errors.Is(err, llm.ErrInvalidOutput) {
				t.Fatalf("err = %v, want ErrInvalidOutput", err)
			}
			if got := len(model.Requests()); got != 2 {
				t.Errorf("made %d model requests, want 2", got)
			}
			if len(emb.phrases) != 0 {
				t.Errorf("embedded %q, want nothing searched", emb.phrases)
			}
		})
	}
}

func TestRecommendReturnsTheExpansion(t *testing.T) {
	answer := `{"slots":{"top":"pastel blouse","bottom":"linen skirt","one_piece":"floral midi dress","accessory":"straw hat","shoe":"tan sandals"},` +
		`"exclude_tags":["White","Sequins"],"nice_tags":null}`

	response, err := newRecommendationService(answer, &fakeEmbedder{}, &fakeProducts{}).RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	wantSlots := models.RecommendationExpandedSlots{Top: "pastel blouse", Bottom: "linen skirt", OnePiece: "floral midi dress", Accessory: "straw hat", Shoe: "tan sandals"}
	if response.ExpandedAnswers.Slots != wantSlots {
		t.Errorf("Slots = %+v, want %+v", response.ExpandedAnswers.Slots, wantSlots)
	}
	if !slices.Equal(response.ExpandedAnswers.ExcludeTags, []string{"white", "sequins"}) {
		t.Errorf("ExcludeTags = %q, want the model's tags lowercased", response.ExpandedAnswers.ExcludeTags)
	}
	if response.ExpandedAnswers.NiceTags == nil || len(response.ExpandedAnswers.NiceTags) != 0 {
		t.Errorf("NiceTags = %#v, want an empty, non-nil slice for a null answer", response.ExpandedAnswers.NiceTags)
	}
}

func TestRecommendTrimsSlotPhrases(t *testing.T) {
	answer := strings.Replace(expandedAllSlots, `"pastel blouse"`, `"  pastel blouse  "`, 1)
	emb := &fakeEmbedder{}

	response, err := newRecommendationService(answer, emb, &fakeProducts{}).RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if response.ExpandedAnswers.Slots.Top != "pastel blouse" {
		t.Errorf("Top = %q, want the trimmed phrase", response.ExpandedAnswers.Slots.Top)
	}
	if !slices.Contains(emb.phrases, "pastel blouse") {
		t.Errorf("embedded %q, want the trimmed top phrase", emb.phrases)
	}
}

func TestRecommendHidesARejectedPhrase(t *testing.T) {
	const modalDetail = "DETAIL-SENTINEL-5e21"
	rejected := fmt.Errorf("embedder: 422 Unprocessable Entity: %s: %w", modalDetail, errs.ErrInvalidInput)

	_, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{err: rejected}, &fakeProducts{}).RecommendProducts(context.Background(), summerWedding)
	if err == nil || errors.Is(err, errs.ErrInvalidInput) {
		t.Fatalf("err = %v, want an error that is not ErrInvalidInput", err)
	}
	if strings.Contains(err.Error(), modalDetail) {
		t.Errorf("err = %v, want Modal's detail left out", err)
	}
}

// numberedTags is a JSON array of count distinct tags.
func numberedTags(count int) string {
	quoted := make([]string, count)
	for i := range quoted {
		quoted[i] = fmt.Sprintf(`"tag%d"`, i)
	}
	return "[" + strings.Join(quoted, ",") + "]"
}

func expansionWithShoe(shoe, excludeTags, niceTags string) string {
	return fmt.Sprintf(`{"slots":{"top":"blouse","bottom":"skirt","one_piece":"dress","accessory":"hat","shoe":%q},"exclude_tags":%s,"nice_tags":%s}`, shoe, excludeTags, niceTags)
}

func TestRecommendAcceptsAnExpansionAtTheLimits(t *testing.T) {
	answer := expansionWithShoe(strings.Repeat("é", 100), numberedTags(10), numberedTags(10))
	if _, err := newRecommendationService(answer, &fakeEmbedder{}, &fakeProducts{}).RecommendProducts(context.Background(), summerWedding); err != nil {
		t.Fatalf("RecommendProducts: %v", err)
	}
}

func TestRecommendRejectsAnExpansionOverTheLimits(t *testing.T) {
	tests := map[string]string{
		"11 exclude tags":           expansionWithShoe("sandals", numberedTags(11), numberedTags(0)),
		"11 nice tags":              expansionWithShoe("sandals", numberedTags(0), numberedTags(11)),
		"101 character shoe phrase": expansionWithShoe(strings.Repeat("é", 101), numberedTags(0), numberedTags(0)),
	}

	for name, answer := range tests {
		t.Run(name, func(t *testing.T) {
			model := &llmtest.Fake{Text: answer}
			emb := &fakeEmbedder{}
			service := services.NewRecommendationService(&repository.Repository{Product: &fakeProducts{}, User: &fakeUsers{}}, model, emb)

			_, err := service.RecommendProducts(context.Background(), summerWedding)
			if !errors.Is(err, llm.ErrInvalidOutput) {
				t.Fatalf("err = %v, want ErrInvalidOutput", err)
			}
			if strings.Contains(err.Error(), "tag1") || strings.Contains(err.Error(), "é") {
				t.Errorf("err = %v, want sizes only, not the model's text", err)
			}
			if got := len(model.Requests()); got != 2 {
				t.Errorf("made %d model requests, want 2", got)
			}
			if len(emb.phrases) != 0 {
				t.Errorf("embedded %q, want nothing sent once the expansion is over a limit", emb.phrases)
			}
		})
	}
}

func TestRecommendSurfacesErrors(t *testing.T) {
	errEmbed := errors.New("embedder down")
	errSearch := errors.New("database down")
	errUserLookup := errors.New("users query failed")

	tests := []struct {
		name     string
		answer   string
		emb      *fakeEmbedder
		products *fakeProducts
		users    *fakeUsers
		want     error
	}{
		{name: "invalid model answer", answer: `Sure! A blouse.`, emb: &fakeEmbedder{}, products: &fakeProducts{}, users: &fakeUsers{}, want: llm.ErrInvalidOutput},
		{name: "embedder", answer: expandedAllSlots, emb: &fakeEmbedder{err: errEmbed}, products: &fakeProducts{}, users: &fakeUsers{}, want: errEmbed},
		{name: "search", answer: expandedAllSlots, emb: &fakeEmbedder{}, products: &fakeProducts{err: errSearch}, users: &fakeUsers{}, want: errSearch},
		{name: "user lookup", answer: expandedAllSlots, emb: &fakeEmbedder{}, products: &fakeProducts{}, users: &fakeUsers{err: errUserLookup}, want: errUserLookup},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			repo := &repository.Repository{Product: tt.products, User: tt.users}
			_, err := services.NewRecommendationService(repo, &llmtest.Fake{Text: tt.answer}, tt.emb).RecommendProducts(context.Background(), summerWedding)
			if !errors.Is(err, tt.want) {
				t.Fatalf("err = %v, want %v", err, tt.want)
			}
		})
	}
}

func TestRecommendWithoutAUsersRowStillReturnsOutfits(t *testing.T) {
	repo := &repository.Repository{Product: &fakeProducts{}, User: &fakeUsers{err: errs.ErrNotFound}}
	service := services.NewRecommendationService(repo, &llmtest.Fake{Text: expandedAllSlots}, &fakeEmbedder{})

	got, err := service.RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if len(got.Outfits) != productsPerSlot {
		t.Errorf("got %d outfits, want %d", len(got.Outfits), productsPerSlot)
	}
}

func TestRecommendSendsTheShoppersStylePreferences(t *testing.T) {
	var mu sync.Mutex
	var sentBody []byte
	gateway := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		mu.Lock()
		sentBody = body
		mu.Unlock()
		content, _ := json.Marshal(expandedAllSlots)
		w.Header().Set("Content-Type", "application/json")
		_, _ = fmt.Fprintf(w, `{"id":"c1","object":"chat.completion","created":0,"model":"vendor/test-model",`+
			`"choices":[{"index":0,"message":{"role":"assistant","content":%s},"finish_reason":"stop"}],`+
			`"usage":{"prompt_tokens":1,"completion_tokens":1,"total_tokens":2}}`, content)
	}))
	t.Cleanup(gateway.Close)
	model := llm.New(context.Background(), config.LLMConfig{APIKey: "test-key", BaseURL: gateway.URL, Model: "vendor/test-model"})

	shopperID := uuid.New()
	users := &fakeUsers{user: models.User{StylePreferences: &models.StylePreferences{Bottoms: []string{"skirt"}, Shoes: []string{"flats"}}}}
	repo := &repository.Repository{Product: &fakeProducts{}, User: users}
	ctx := auth.WithUserID(context.Background(), shopperID)
	if _, err := services.NewRecommendationService(repo, model, &fakeEmbedder{}).RecommendProducts(ctx, summerWedding); err != nil {
		t.Fatalf("Recommend: %v", err)
	}

	if users.requestedID != shopperID {
		t.Errorf("looked up user %s, want the signed-in shopper %s", users.requestedID, shopperID)
	}
	answers, _ := json.Marshal(map[string]string{"occasion": "summer wedding", "saved preferences": "bottoms: skirt; shoes: flats"})
	// the gateway body carries the prompt as a JSON string, so the answers appear there string-escaped
	escaped, _ := json.Marshal(string(answers))
	mu.Lock()
	defer mu.Unlock()
	if !bytes.Contains(sentBody, escaped[1:len(escaped)-1]) {
		t.Errorf("gateway body = %s, want the shopper's picks under the saved preferences key: %s", sentBody, answers)
	}
}

func TestRecommendPassesEachSlotItsTypePicks(t *testing.T) {
	preferences := &models.StylePreferences{Neckline: []string{"modest"}, Bottoms: []string{"skirt"}, Shoes: []string{"flats", "boots"}}
	products := &fakeProducts{}
	repo := &repository.Repository{Product: products, User: &fakeUsers{user: models.User{StylePreferences: preferences}}}
	ctx := auth.WithUserID(context.Background(), uuid.New())

	if _, err := services.NewRecommendationService(repo, &llmtest.Fake{Text: expandedAllSlots}, &fakeEmbedder{}).RecommendProducts(ctx, summerWedding); err != nil {
		t.Fatalf("Recommend: %v", err)
	}

	want := map[models.ProductSlot][]string{
		models.SlotTop:       preferences.Neckline,
		models.SlotBottom:    preferences.Bottoms,
		models.SlotAccessory: nil,
		models.SlotShoe:      preferences.Shoes,
	}
	for slot, call := range products.callsBySlot() {
		if !slices.Equal(call.typePicks, want[slot]) {
			t.Errorf("%s searched with type picks %q, want %q", slot, call.typePicks, want[slot])
		}
	}
}

func TestRecommendPicksTheBetterShapeAtEachRank(t *testing.T) {
	tests := []struct {
		name   string
		counts map[models.ProductSlot]int
		scores map[models.ProductSlot]float64
		want   [][]string
	}{
		{
			name:   "one-piece scores lower than the top and bottom average",
			scores: map[models.ProductSlot]float64{models.SlotTop: 0.1, models.SlotBottom: 0.5, models.SlotOnePiece: 0.25},
			want: [][]string{
				{"", "", "one_piece 1", "accessory 1", "shoe 1"},
				{"", "", "one_piece 2", "accessory 2", "shoe 2"},
				{"", "", "one_piece 3", "accessory 3", "shoe 3"},
			},
		},
		{
			name:   "top and bottom average lower than the one-piece",
			scores: map[models.ProductSlot]float64{models.SlotTop: 0.1, models.SlotBottom: 0.5, models.SlotOnePiece: 0.35},
			want: [][]string{
				{"top 1", "bottom 1", "", "accessory 1", "shoe 1"},
				{"top 2", "bottom 2", "", "accessory 2", "shoe 2"},
				{"top 3", "bottom 3", "", "accessory 3", "shoe 3"},
			},
		},
		{
			name:   "bottoms ran out and the lone top matched better",
			counts: map[models.ProductSlot]int{models.SlotBottom: 1},
			want: [][]string{
				{"top 1", "bottom 1", "", "accessory 1", "shoe 1"},
				{"top 2", "", "", "accessory 2", "shoe 2"},
				{"top 3", "", "", "accessory 3", "shoe 3"},
			},
		},
		{
			name:   "bottoms ran out and the one-piece matched better than the lone top",
			counts: map[models.ProductSlot]int{models.SlotBottom: 1},
			scores: map[models.ProductSlot]float64{models.SlotTop: 0.5, models.SlotBottom: 0.1, models.SlotOnePiece: 0.4},
			want: [][]string{
				{"top 1", "bottom 1", "", "accessory 1", "shoe 1"},
				{"", "", "one_piece 2", "accessory 2", "shoe 2"},
				{"", "", "one_piece 3", "accessory 3", "shoe 3"},
			},
		},
		{
			name:   "tops and bottoms ran out",
			counts: map[models.ProductSlot]int{models.SlotTop: 1, models.SlotBottom: 1},
			scores: map[models.ProductSlot]float64{models.SlotOnePiece: 1},
			want: [][]string{
				{"top 1", "bottom 1", "", "accessory 1", "shoe 1"},
				{"", "", "one_piece 2", "accessory 2", "shoe 2"},
				{"", "", "one_piece 3", "accessory 3", "shoe 3"},
			},
		},
		{
			name:   "one-pieces ran out",
			counts: map[models.ProductSlot]int{models.SlotOnePiece: 1},
			scores: map[models.ProductSlot]float64{models.SlotOnePiece: -1},
			want: [][]string{
				{"", "", "one_piece 1", "accessory 1", "shoe 1"},
				{"top 2", "bottom 2", "", "accessory 2", "shoe 2"},
				{"top 3", "bottom 3", "", "accessory 3", "shoe 3"},
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			products := &fakeProducts{counts: tt.counts, scores: tt.scores}
			response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), summerWedding)
			if err != nil {
				t.Fatalf("Recommend: %v", err)
			}
			if len(response.Outfits) != len(tt.want) {
				t.Fatalf("got %d outfits, want %d", len(response.Outfits), len(tt.want))
			}
			for i, outfit := range response.Outfits {
				if got := outfitTitles(outfit); !slices.Equal(got, tt.want[i]) {
					t.Errorf("outfit %d = %q, want %q", i, got, tt.want[i])
				}
			}
		})
	}
}

func TestRecommendSwapsInABirdieAndClairePieceWhenEveryPieceIsABasic(t *testing.T) {
	basic, birdieAndClaire := models.SourceBasic, models.SourceBirdieAndClaire
	products := &fakeProducts{ranks: map[models.ProductSlot][]fakeRank{
		models.SlotTop:       {{basic, 0.1}, {birdieAndClaire, 0.3}, {basic, 0.4}},
		models.SlotBottom:    {{basic, 0}, {basic, 0}, {basic, 0}},
		models.SlotOnePiece:  {{basic, 1}, {basic, 1}, {basic, 1}},
		models.SlotAccessory: {{basic, 0}, {basic, 0}, {basic, 0}},
		models.SlotShoe:      {{basic, 0.1}, {birdieAndClaire, 0.15}, {basic, 0.2}},
	}}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	want := [][]string{
		{"top 1", "bottom 1", "", "accessory 1", "shoe 2"},
		{"top 2", "bottom 2", "", "accessory 2", "shoe 2"},
		{"top 2", "bottom 3", "", "accessory 3", "shoe 3"},
	}
	for i, outfit := range response.Outfits {
		if got := outfitTitles(outfit); !slices.Equal(got, want[i]) {
			t.Errorf("outfit %d = %q, want %q", i, got, want[i])
		}
	}
}

func TestRecommendLeavesAnOutfitWithABirdieAndClairePieceAlone(t *testing.T) {
	basic, birdieAndClaire := models.SourceBasic, models.SourceBirdieAndClaire
	products := &fakeProducts{ranks: map[models.ProductSlot][]fakeRank{
		models.SlotTop:       {{basic, 0}},
		models.SlotBottom:    {{birdieAndClaire, 0}},
		models.SlotOnePiece:  {},
		models.SlotAccessory: {{basic, 0}},
		models.SlotShoe:      {{basic, 0.1}, {birdieAndClaire, 0.1}},
	}}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	want := []string{"top 1", "bottom 1", "", "accessory 1", "shoe 1"}
	if got := outfitTitles(response.Outfits[0]); !slices.Equal(got, want) {
		t.Errorf("outfit 0 = %q, want %q", got, want)
	}
}

func TestRecommendLeavesAnOutfitAloneWhenNoSlotHasABirdieAndClaireOption(t *testing.T) {
	allBasics := []fakeRank{{models.SourceBasic, 0}, {models.SourceBasic, 0}, {models.SourceBasic, 0}}
	products := &fakeProducts{ranks: map[models.ProductSlot][]fakeRank{
		models.SlotTop:       allBasics,
		models.SlotBottom:    allBasics,
		models.SlotOnePiece:  {},
		models.SlotAccessory: allBasics,
		models.SlotShoe:      allBasics,
	}}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	for i, outfit := range response.Outfits {
		rank := i + 1
		want := []string{fmt.Sprintf("top %d", rank), fmt.Sprintf("bottom %d", rank), "", fmt.Sprintf("accessory %d", rank), fmt.Sprintf("shoe %d", rank)}
		if got := outfitTitles(outfit); !slices.Equal(got, want) {
			t.Errorf("outfit %d = %q, want %q", i, got, want)
		}
	}
}

func TestRecommendSwapsInAFallbackBirdieAndClairePieceWhenEveryRankedPieceIsABasic(t *testing.T) {
	allBasics := []fakeRank{{models.SourceBasic, 0.1}, {models.SourceBasic, 0.2}, {models.SourceBasic, 0.3}}
	products := &fakeProducts{
		ranks: map[models.ProductSlot][]fakeRank{
			models.SlotTop:       allBasics,
			models.SlotBottom:    allBasics,
			models.SlotOnePiece:  {},
			models.SlotAccessory: allBasics,
			models.SlotShoe:      allBasics,
		},
		birdieAndClaireScores: map[models.ProductSlot]float64{models.SlotTop: 0.5, models.SlotShoe: 0.35},
	}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	want := [][]string{
		{"top 1", "bottom 1", "", "accessory 1", "shoe birdie and claire"},
		{"top 2", "bottom 2", "", "accessory 2", "shoe birdie and claire"},
		{"top 3", "bottom 3", "", "accessory 3", "shoe birdie and claire"},
	}
	for i, outfit := range response.Outfits {
		if got := outfitTitles(outfit); !slices.Equal(got, want[i]) {
			t.Errorf("outfit %d = %q, want %q", i, got, want[i])
		}
	}
}

func TestRecommendBreaksAScoreTieWithOneShape(t *testing.T) {
	products := &fakeProducts{scores: map[models.ProductSlot]float64{models.SlotTop: 0.25, models.SlotBottom: 0.75, models.SlotOnePiece: 0.5}}

	response, err := newRecommendationService(expandedAllSlots, &fakeEmbedder{}, products).RecommendProducts(context.Background(), summerWedding)
	if err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	for i, outfit := range response.Outfits {
		wearsOnePiece := outfit.Kind == models.OutfitOnePiece && outfit.OnePiece != nil && outfit.Top == nil && outfit.Bottom == nil
		wearsSeparates := outfit.Kind == models.OutfitSeparates && outfit.OnePiece == nil && outfit.Top != nil && outfit.Bottom != nil
		if !wearsOnePiece && !wearsSeparates {
			t.Errorf("outfit %d = %s %q, want either a one-piece or a top and bottom, labeled by kind", i, outfit.Kind, outfitTitles(outfit))
		}
	}
}

func TestRecommendFollowsTheOnePiecePreference(t *testing.T) {
	tests := []struct {
		name          string
		include       bool
		wantOnePieces bool
	}{
		{name: "included", include: true, wantOnePieces: true},
		{name: "left out", include: false, wantOnePieces: false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			products := &fakeProducts{scores: map[models.ProductSlot]float64{models.SlotOnePiece: -1}}
			users := &fakeUsers{user: models.User{StylePreferences: &models.StylePreferences{IncludeOnePieces: tt.include}}}
			repo := &repository.Repository{Product: products, User: users}
			ctx := auth.WithUserID(context.Background(), uuid.New())

			response, err := services.NewRecommendationService(repo, &llmtest.Fake{Text: expandedAllSlots}, &fakeEmbedder{}).RecommendProducts(ctx, summerWedding)
			if err != nil {
				t.Fatalf("Recommend: %v", err)
			}
			if _, searched := products.callsBySlot()[models.SlotOnePiece]; searched != tt.wantOnePieces {
				t.Errorf("searched one-pieces = %v, want %v", searched, tt.wantOnePieces)
			}
			for i, outfit := range response.Outfits {
				if hasOnePiece := outfit.OnePiece != nil; hasOnePiece != tt.wantOnePieces {
					t.Errorf("outfit %d = %q, want a one-piece: %v", i, outfitTitles(outfit), tt.wantOnePieces)
				}
			}
		})
	}
}

func TestRecommendIgnoresTheOnePiecePhraseWhenOnePiecesAreLeftOut(t *testing.T) {
	tests := map[string]string{
		"blank":               `""`,
		"over 100 characters": fmt.Sprintf("%q", strings.Repeat("é", 101)),
	}

	for name, phrase := range tests {
		t.Run(name, func(t *testing.T) {
			answer := strings.Replace(expandedAllSlots, `"floral midi dress"`, phrase, 1)
			users := &fakeUsers{user: models.User{StylePreferences: &models.StylePreferences{IncludeOnePieces: false}}}
			repo := &repository.Repository{Product: &fakeProducts{}, User: users}
			model := &llmtest.Fake{Text: answer}

			if _, err := services.NewRecommendationService(repo, model, &fakeEmbedder{}).RecommendProducts(context.Background(), summerWedding); err != nil {
				t.Fatalf("RecommendProducts: %v", err)
			}
			if got := len(model.Requests()); got != 1 {
				t.Errorf("made %d model requests, want 1", got)
			}
		})
	}
}

func recommendationAPI(t *testing.T, model llm.Client, products *fakeProducts, emb *fakeEmbedder) humatest.TestAPI {
	t.Helper()

	_, api := humatest.New(t, server.APIConfig(&config.Configuration{}))
	routers.RecommendationRoutes(api, types.RouteParams{ServiceParams: &types.ServiceParams{
		Repository: &repository.Repository{Product: products, User: &fakeUsers{}},
		LLM:        model,
		Embedder:   emb,
	}})
	return api
}

func detail(key, value string) map[string]any {
	return map[string]any{"key": key, "value": value}
}

func TestRecommendRouteValidatesTheRequest(t *testing.T) {
	tests := []struct {
		name       string
		body       map[string]any
		wantStatus int
	}{
		{name: "occasion only", body: map[string]any{"occasion": "Workday"}, wantStatus: http.StatusOK},
		{name: "empty details", body: map[string]any{"occasion": "Workday", "details": []any{}}, wantStatus: http.StatusOK},
		{name: "every key", body: map[string]any{"occasion": "Workday", "details": []any{
			detail("weather", "chilly"), detail("setting", "indoors"), detail("conditions", "rainy,windy"), detail("vibe", "chic"), detail("custom", "no heels"),
		}}, wantStatus: http.StatusOK},
		{name: "outdoors setting", body: map[string]any{"occasion": "Workday", "details": []any{detail("setting", "outdoors")}}, wantStatus: http.StatusOK},
		{name: "one condition", body: map[string]any{"occasion": "Workday", "details": []any{detail("conditions", "humid")}}, wantStatus: http.StatusOK},
		{name: "every condition", body: map[string]any{"occasion": "Workday", "details": []any{detail("conditions", "humid,rainy,snowy,stormy,windy")}}, wantStatus: http.StatusOK},
		{name: "occasion of 250 characters", body: map[string]any{"occasion": strings.Repeat("o", 250)}, wantStatus: http.StatusOK},
		{name: "custom of 250 characters", body: map[string]any{"occasion": "Workday", "details": []any{detail("custom", strings.Repeat("c", 250))}}, wantStatus: http.StatusOK},

		{name: "missing occasion", body: map[string]any{}, wantStatus: http.StatusUnprocessableEntity},
		{name: "empty occasion", body: map[string]any{"occasion": ""}, wantStatus: http.StatusUnprocessableEntity},
		{name: "blank occasion", body: map[string]any{"occasion": "   "}, wantStatus: http.StatusUnprocessableEntity},
		{name: "occasion of 251 characters", body: map[string]any{"occasion": strings.Repeat("o", 251)}, wantStatus: http.StatusUnprocessableEntity},
		{name: "unknown key", body: map[string]any{"occasion": "Workday", "details": []any{detail("budget", "low")}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "repeated key", body: map[string]any{"occasion": "Workday", "details": []any{
			detail("vibe", "chic"), detail("vibe", "casual"),
		}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "unlisted weather", body: map[string]any{"occasion": "Workday", "details": []any{detail("weather", "sunny")}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "unlisted setting", body: map[string]any{"occasion": "Workday", "details": []any{detail("setting", "underwater")}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "unlisted condition", body: map[string]any{"occasion": "Workday", "details": []any{detail("conditions", "humid,foggy")}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "repeated condition", body: map[string]any{"occasion": "Workday", "details": []any{detail("conditions", "rainy,windy,rainy")}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "empty condition", body: map[string]any{"occasion": "Workday", "details": []any{detail("conditions", "humid,")}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "vibe in another case", body: map[string]any{"occasion": "Workday", "details": []any{detail("vibe", "Chic")}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "empty value", body: map[string]any{"occasion": "Workday", "details": []any{detail("custom", "")}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "blank custom", body: map[string]any{"occasion": "Workday", "details": []any{detail("custom", "   ")}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "custom of 251 characters", body: map[string]any{"occasion": "Workday", "details": []any{detail("custom", strings.Repeat("c", 251))}}, wantStatus: http.StatusUnprocessableEntity},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			model := &llmtest.Fake{Text: expandedAllSlots}
			response := recommendationAPI(t, model, &fakeProducts{}, &fakeEmbedder{}).Post("/api/v1/recommend", tt.body)
			if response.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d: %s", response.Code, tt.wantStatus, response.Body)
			}
			if tt.wantStatus != http.StatusOK && len(model.Requests()) != 0 {
				t.Errorf("made %d model requests for a rejected body, want 0", len(model.Requests()))
			}
		})
	}
}

// TestRecommendRouteSendsEachAnswerUnderItsLabel runs the real llm client, since the prompt input is unexported.
func TestRecommendRouteSendsEachAnswerUnderItsLabel(t *testing.T) {
	var mu sync.Mutex
	var sentBody []byte
	gateway := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		mu.Lock()
		sentBody = body
		mu.Unlock()
		content, _ := json.Marshal(expandedAllSlots)
		w.Header().Set("Content-Type", "application/json")
		_, _ = fmt.Fprintf(w, `{"id":"c1","object":"chat.completion","created":0,"model":"vendor/test-model",`+
			`"choices":[{"index":0,"message":{"role":"assistant","content":%s},"finish_reason":"stop"}],`+
			`"usage":{"prompt_tokens":1,"completion_tokens":1,"total_tokens":2}}`, content)
	}))
	t.Cleanup(gateway.Close)
	model := llm.New(context.Background(), config.LLMConfig{APIKey: "test-key", BaseURL: gateway.URL, Model: "vendor/test-model"})

	response := recommendationAPI(t, model, &fakeProducts{}, &fakeEmbedder{}).Post("/api/v1/recommend", map[string]any{
		"occasion": "  Workday ",
		"details":  []any{detail("weather", "chilly"), detail("setting", "indoors"), detail("conditions", "rainy,windy"), detail("vibe", "chic"), detail("custom", "  no heels  ")},
	})
	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200: %s", response.Code, response.Body)
	}

	answers, _ := json.Marshal(map[string]string{"occasion": "Workday", "weather": "chilly", "setting": "indoors", "conditions": "rainy,windy", "vibe": "chic", "custom": "no heels"})
	// the gateway body carries the prompt as a JSON string, so the answers appear there string-escaped
	escaped, _ := json.Marshal(string(answers))
	mu.Lock()
	defer mu.Unlock()
	if !bytes.Contains(sentBody, escaped[1:len(escaped)-1]) {
		t.Errorf("gateway body = %s, want the trimmed answers under their labels: %s", sentBody, answers)
	}
}

func TestRecommendRouteReturnsOutfits(t *testing.T) {
	response := recommendationAPI(t, &llmtest.Fake{Text: expandedAllSlots}, &fakeProducts{}, &fakeEmbedder{}).
		Post("/api/v1/recommend", map[string]any{"occasion": "summer wedding"})
	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200: %s", response.Code, response.Body)
	}

	var decoded models.RecommendationResponse
	if err := json.Unmarshal(response.Body.Bytes(), &decoded); err != nil {
		t.Fatalf("decode body %s: %v", response.Body, err)
	}
	if len(decoded.Outfits) != productsPerSlot {
		t.Fatalf("got %d outfits, want %d: %s", len(decoded.Outfits), productsPerSlot, response.Body)
	}
	if got := outfitTitles(decoded.Outfits[0]); !slices.Equal(got, []string{"top 1", "bottom 1", "", "accessory 1", "shoe 1"}) {
		t.Errorf("first outfit = %q, want each slot's first product", got)
	}
	if kind := decoded.Outfits[0].Kind; kind != models.OutfitSeparates {
		t.Errorf("first outfit kind = %q, want %q", kind, models.OutfitSeparates)
	}
}

func TestRecommendRouteLeavesOutAnEmptySlot(t *testing.T) {
	products := &fakeProducts{counts: map[models.ProductSlot]int{models.SlotShoe: 0}}

	response := recommendationAPI(t, &llmtest.Fake{Text: expandedAllSlots}, products, &fakeEmbedder{}).
		Post("/api/v1/recommend", map[string]any{"occasion": "summer wedding"})
	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200: %s", response.Code, response.Body)
	}
	var body struct {
		Outfits []map[string]json.RawMessage `json:"outfits"`
	}
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil || len(body.Outfits) != productsPerSlot {
		t.Fatalf("body = %s, want %d outfits", response.Body, productsPerSlot)
	}
	if _, hasShoe := body.Outfits[0]["shoe"]; hasShoe || len(body.Outfits[0]) != 4 {
		t.Errorf("first outfit = %s, want kind, top, bottom and accessory with no shoe key", response.Body)
	}
}

func TestRecommendRouteReturnsAnEmptyListWhenNoOutfitFits(t *testing.T) {
	products := &fakeProducts{counts: emptyCatalog}

	response := recommendationAPI(t, &llmtest.Fake{Text: expandedAllSlots}, products, &fakeEmbedder{}).
		Post("/api/v1/recommend", map[string]any{"occasion": "summer wedding"})
	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200: %s", response.Code, response.Body)
	}
	var body struct {
		Outfits json.RawMessage `json:"outfits"`
	}
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil || string(body.Outfits) != "[]" {
		t.Errorf("outfits = %s, want []", body.Outfits)
	}
}

func TestRecommendRouteReturnsTheExpandedAnswers(t *testing.T) {
	response := recommendationAPI(t, &llmtest.Fake{Text: expandedAllSlots}, &fakeProducts{}, &fakeEmbedder{}).
		Post("/api/v1/recommend", map[string]any{"occasion": "summer wedding"})
	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200: %s", response.Code, response.Body)
	}

	var body struct {
		ExpandedAnswers map[string]json.RawMessage `json:"expanded_answers"`
	}
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body %s: %v", response.Body, err)
	}
	var slots map[string]*string
	if err := json.Unmarshal(body.ExpandedAnswers["slots"], &slots); err != nil {
		t.Fatalf("decode expanded_answers.slots in %s: %v", response.Body, err)
	}
	for _, slot := range []string{"top", "bottom", "one_piece", "accessory", "shoe"} {
		if slots[slot] == nil {
			t.Errorf("expanded_answers.slots lacks %s: %s", slot, response.Body)
		}
	}
	for _, key := range []string{"exclude_tags", "nice_tags"} {
		var tags []string
		if err := json.Unmarshal(body.ExpandedAnswers[key], &tags); err != nil || tags == nil {
			t.Errorf("expanded_answers.%s = %s, want an array", key, body.ExpandedAnswers[key])
		}
	}
}

// deadlineLLM records the deadline on the ctx it is called with.
type deadlineLLM struct {
	deadline    time.Time
	hasDeadline bool
}

func (d *deadlineLLM) Generate(ctx context.Context, _ llm.Request) (llm.Response, error) {
	d.deadline, d.hasDeadline = ctx.Deadline()
	return llm.Response{Text: expandedAllSlots}, nil
}

func (d *deadlineLLM) GenerateStream(context.Context, llm.Request) (llm.ChunkReader, error) {
	return nil, errors.New("not used")
}

func TestRecommendBoundsTheModelCall(t *testing.T) {
	// mirrors expandAnswersTimeout, which is unexported in services
	const expandAnswersTimeout = 30 * time.Second
	model := &deadlineLLM{}
	service := services.NewRecommendationService(&repository.Repository{Product: &fakeProducts{}, User: &fakeUsers{}}, model, &fakeEmbedder{})

	start := time.Now()
	if _, err := service.RecommendProducts(context.Background(), summerWedding); err != nil {
		t.Fatalf("Recommend: %v", err)
	}
	if !model.hasDeadline {
		t.Fatal("the model was called without a deadline")
	}
	if model.deadline.Before(start) || model.deadline.After(time.Now().Add(expandAnswersTimeout)) {
		t.Errorf("deadline = %v, want within %v of %v", model.deadline, expandAnswersTimeout, start)
	}
}

func TestRecommendRouteServerErrors(t *testing.T) {
	rejected := fmt.Errorf("embedder: 422 Unprocessable Entity: too long: %w", errs.ErrInvalidInput)
	tests := []struct {
		name   string
		answer string
		emb    *fakeEmbedder
	}{
		{name: "rejected phrase", answer: expandedAllSlots, emb: &fakeEmbedder{err: rejected}},
		{name: "blank slot phrase", answer: strings.Replace(expandedAllSlots, `"straw hat"`, `""`, 1), emb: &fakeEmbedder{}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			response := recommendationAPI(t, &llmtest.Fake{Text: tt.answer}, &fakeProducts{}, tt.emb).Post("/api/v1/recommend", map[string]any{"occasion": "summer wedding"})
			if response.Code != http.StatusInternalServerError {
				t.Fatalf("status = %d, want %d: %s", response.Code, http.StatusInternalServerError, response.Body)
			}
		})
	}
}
