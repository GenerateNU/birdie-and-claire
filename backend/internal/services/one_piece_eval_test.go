package services

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"maps"
	"os"
	"slices"
	"strings"
	"sync"
	"testing"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/config"
	"birdie-and-claire/internal/embedder"
	"birdie-and-claire/internal/llm"
	"birdie-and-claire/internal/llm/llmtest"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
)

const (
	onePieceEvalRequestsPath   = "../tests/testdata/one_piece_eval.json"
	onePieceEvalEmbeddingsPath = "../tests/testdata/one_piece_eval_embeddings.json"
)

// zeroBiasIndex is the sweep's baseline, the comparison before any bias
const zeroBiasIndex = 6

var onePieceBiasSweep = []float64{-0.15, -0.10, -0.08, -0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06, 0.08, 0.10, 0.15}

// onePieceEvalGroup says which part of the choosing rule in docs/Style_Preferences_Design.md a request counts toward.
type onePieceEvalGroup string

const (
	// formal and semi-formal occasions, which should get at least one dress for most requests
	groupDressy onePieceEvalGroup = "dressy"
	// everyday and work occasions, which should stay mostly separates
	groupEveryday onePieceEvalGroup = "everyday"
	// occasions where either shape suits, held only to the no-worse-match part of the rule
	groupOpen onePieceEvalGroup = "open"
	// the shopper typed that they want a dress, which the rule leaves to a later prefer_one_piece flag
	groupAsksForDress onePieceEvalGroup = "asks_for_dress"
)

type onePieceEvalRequest struct {
	Name  string            `json:"name"`
	Group onePieceEvalGroup `json:"group"`
	// the labels a piece needs to suit the request, compared with its attributes->'tags'
	Fit     occasionFit                  `json:"fit"`
	Request models.RecommendationRequest `json:"request"`
	// the AI step's answer, recorded once by TestRecordOnePieceEval so the sweep never calls the model
	ExpandAnswersResponse json.RawMessage `json:"expand_answers_response"`
}

type occasionFit struct {
	Occasions []string `json:"occasions"`
	Formality []string `json:"formality"`
}

type onePieceEvalFixture struct {
	Requests []onePieceEvalRequest `json:"requests"`
}

// TestRecordOnePieceEval sends each fixture request through the real recommender, with the real AI step and embedder,
// and records the AI step's answer into the fixture and every slot phrase's embedding into the embeddings file. Run it
// once per change to the requests or the prompt, with every env var the API needs:
//
//	ONE_PIECE_EVAL_RECORD=1 go test ./internal/services -run TestRecordOnePieceEval -v
func TestRecordOnePieceEval(t *testing.T) {
	if os.Getenv("ONE_PIECE_EVAL_RECORD") != "1" {
		t.Skip("set ONE_PIECE_EVAL_RECORD=1 to call the AI step and embedder")
	}
	cfg, err := config.Load()
	if err != nil {
		t.Fatalf("load config: %v", err)
	}
	db := openReadOnlyEvalDB(t)
	fixture := readOnePieceEvalFixture(t)
	model := &recordingLLM{Client: llm.New(context.Background(), cfg.LLM)}
	phrases := &recordingEmbedder{Embedder: embedder.New(cfg.Embedder), embeddings: map[string][]float32{}}
	service := NewRecommendationService(repository.New(db), model, phrases)

	for i, request := range fixture.Requests {
		if _, err := service.RecommendProducts(anonymousShopper(), request.Request); err != nil {
			t.Fatalf("%s: RecommendProducts: %v", request.Name, err)
		}
		fixture.Requests[i].ExpandAnswersResponse = json.RawMessage(model.lastResponse)
	}

	encoded, err := json.MarshalIndent(fixture, "", "  ")
	if err != nil {
		t.Fatalf("encode fixture: %v", err)
	}
	if err := os.WriteFile(onePieceEvalRequestsPath, append(encoded, '\n'), 0o644); err != nil {
		t.Fatalf("write fixture: %v", err)
	}
	writeOnePieceEvalEmbeddings(t, phrases.embeddings)
}

// TestOnePieceEval replays each fixture request's recorded answer and phrase embeddings through the real recommender at
// every onePieceBias in onePieceBiasSweep, and logs per request how many of its outfits are one-pieces, along with its
// best one-piece and separates scores. Products and their labels come from DATABASE_URL, opened read-only, so the
// numbers belong to whatever catalog it points at:
//
//	ONE_PIECE_EVAL=1 go test ./internal/services -run TestOnePieceEval -v
func TestOnePieceEval(t *testing.T) {
	if os.Getenv("ONE_PIECE_EVAL") != "1" {
		t.Skip("set ONE_PIECE_EVAL=1 and point DATABASE_URL at a catalog to run the one-piece sweep")
	}
	db := openReadOnlyEvalDB(t)
	repo := repository.New(db)
	fixture := readOnePieceEvalFixture(t)
	phrases := &replayEmbedder{embeddings: readOnePieceEvalEmbeddings(t)}
	fitLabels := readFitLabels(t, db)

	outfitsByBias := recommendAtEveryBias(t, repo, phrases, fixture)

	var report strings.Builder
	fmt.Fprintf(&report, "\ncatalog: %s\n", describeCatalog(t, db))
	writeRequestTable(t, &report, repo, phrases, fixture, outfitsByBias, fitLabels)
	fmt.Fprintf(&report, "\n%-62s", "summary")
	for _, bias := range onePieceBiasSweep {
		fmt.Fprintf(&report, " %5.2f", bias)
	}
	report.WriteString("\n")
	summaryRows := []struct {
		label string
		value func(b int) string
	}{
		{"dressy requests with at least 1 one-piece", func(b int) string {
			return countRequests(fixture, groupDressy, func(r int) bool { return countOnePieces(outfitsByBias[b][r]) > 0 })
		}},
		{"everyday one-piece outfits", func(b int) string { return countGroupOnePieces(fixture, outfitsByBias[b], groupEveryday) }},
		{"open one-piece outfits", func(b int) string { return countGroupOnePieces(fixture, outfitsByBias[b], groupOpen) }},
		{"asks-for-dress requests with at least 1 one-piece", func(b int) string {
			return countRequests(fixture, groupAsksForDress, func(r int) bool { return countOnePieces(outfitsByBias[b][r]) > 0 })
		}},
		{"one-piece outfits, every request", func(b int) string {
			var onePieces, outfits int
			for r := range fixture.Requests {
				onePieces += countOnePieces(outfitsByBias[b][r])
				outfits += len(outfitsByBias[b][r])
			}
			return fmt.Sprintf("%d/%d", onePieces, outfits)
		}},
		{"swaps that fit worse than the outfit at bias 0", func(b int) string {
			var worse int
			for r, request := range fixture.Requests {
				worse += worseSwaps(outfitsByBias[b][r], outfitsByBias[zeroBiasIndex][r], request.Fit, fitLabels)
			}
			return fmt.Sprint(worse)
		}},
	}
	for _, row := range summaryRows {
		fmt.Fprintf(&report, "%-62s", row.label)
		for b := range onePieceBiasSweep {
			fmt.Fprintf(&report, " %5s", row.value(b))
		}
		report.WriteString("\n")
	}
	t.Log(report.String())
}

// recommendAtEveryBias returns each request's outfits at each bias, indexed by bias and then by request.
func recommendAtEveryBias(t *testing.T, repo *repository.Repository, phrases embedder.Embedder, fixture onePieceEvalFixture) [][][]models.RecommendedOutfit {
	t.Helper()

	outfitsByBias := make([][][]models.RecommendedOutfit, len(onePieceBiasSweep))
	for b, bias := range onePieceBiasSweep {
		outfitsByBias[b] = make([][]models.RecommendedOutfit, len(fixture.Requests))
		for r, request := range fixture.Requests {
			if len(request.ExpandAnswersResponse) == 0 {
				t.Fatalf("%s has no recorded answer; run TestRecordOnePieceEval first", request.Name)
			}
			service := &recommendationService{repo: repo, llm: &llmtest.Fake{Text: string(request.ExpandAnswersResponse)},
				embedder: phrases, onePieceBias: bias}
			response, err := service.RecommendProducts(anonymousShopper(), request.Request)
			if err != nil {
				t.Fatalf("%s at bias %.2f: RecommendProducts: %v", request.Name, bias, err)
			}
			outfitsByBias[b][r] = response.Outfits
		}
	}
	return outfitsByBias
}

func writeRequestTable(t *testing.T, report *strings.Builder, repo *repository.Repository, phrases embedder.Embedder, fixture onePieceEvalFixture,
	outfitsByBias [][][]models.RecommendedOutfit, fitLabels map[uuid.UUID]occasionFit,
) {
	t.Helper()

	fmt.Fprintf(report, "\none-piece outfits of each request's 3, by onePieceBias; * marks a swap of shape that fits the request worse than the outfit at bias 0\n")
	fmt.Fprintf(report, "%-36s %-14s %6s %6s %6s", "request", "group", "dress", "separ", "gap")
	for _, bias := range onePieceBiasSweep {
		fmt.Fprintf(report, " %5.2f", bias)
	}
	report.WriteString("\n")
	for r, request := range fixture.Requests {
		dressScore, separatesScore := bestScores(t, repo, phrases, request)
		fmt.Fprintf(report, "%-36s %-14s %6.3f %6.3f %6.3f", request.Name, request.Group, dressScore, separatesScore, dressScore-separatesScore)
		for b := range onePieceBiasSweep {
			outfits := outfitsByBias[b][r]
			worse := ""
			if worseSwaps(outfits, outfitsByBias[zeroBiasIndex][r], request.Fit, fitLabels) > 0 {
				worse = "*"
			}
			fmt.Fprintf(report, " %4s ", fmt.Sprintf("%d%s", countOnePieces(outfits), worse))
		}
		report.WriteString("\n")
	}

}

func anonymousShopper() context.Context {
	// no users row, so no style preferences and one-pieces allowed, as for a shopper who skipped onboarding
	return auth.WithUserID(context.Background(), uuid.New())
}

// openReadOnlyEvalDB opens DATABASE_URL with every connection read-only, since the eval may point at production.
func openReadOnlyEvalDB(t *testing.T) *sql.DB {
	t.Helper()

	cfg, err := config.LoadDatabase()
	if err != nil {
		t.Fatalf("load database config: %v", err)
	}
	connConfig, err := pgx.ParseConfig(cfg.URL)
	if err != nil {
		t.Fatalf("parse DATABASE_URL: %v", err)
	}
	connConfig.RuntimeParams["default_transaction_read_only"] = "on"
	db := stdlib.OpenDB(*connConfig)
	t.Cleanup(func() { _ = db.Close() })
	if err := db.PingContext(context.Background()); err != nil {
		t.Fatalf("ping database: %v", err)
	}
	return db
}

func readOnePieceEvalFixture(t *testing.T) onePieceEvalFixture {
	t.Helper()

	raw, err := os.ReadFile(onePieceEvalRequestsPath)
	if err != nil {
		t.Fatalf("read fixture: %v", err)
	}
	var fixture onePieceEvalFixture
	if err := json.Unmarshal(raw, &fixture); err != nil {
		t.Fatalf("parse fixture: %v", err)
	}
	return fixture
}

func readOnePieceEvalEmbeddings(t *testing.T) map[string][]float32 {
	t.Helper()

	raw, err := os.ReadFile(onePieceEvalEmbeddingsPath)
	if err != nil {
		t.Fatalf("read embeddings: %v; run TestRecordOnePieceEval first", err)
	}
	var embeddings map[string][]float32
	if err := json.Unmarshal(raw, &embeddings); err != nil {
		t.Fatalf("parse embeddings: %v", err)
	}
	return embeddings
}

// writeOnePieceEvalEmbeddings writes one phrase per line, sorted, so a re-record diffs by phrase.
func writeOnePieceEvalEmbeddings(t *testing.T, embeddings map[string][]float32) {
	t.Helper()

	var file bytes.Buffer
	file.WriteString("{\n")
	phrases := slices.Sorted(maps.Keys(embeddings))
	for i, phrase := range phrases {
		key, _ := json.Marshal(phrase)
		vector, _ := json.Marshal(embeddings[phrase])
		file.Write(key)
		file.WriteString(": ")
		file.Write(vector)
		if i < len(phrases)-1 {
			file.WriteString(",")
		}
		file.WriteString("\n")
	}
	file.WriteString("}\n")
	if err := os.WriteFile(onePieceEvalEmbeddingsPath, file.Bytes(), 0o644); err != nil {
		t.Fatalf("write embeddings: %v", err)
	}
}

// readFitLabels returns every active product's labeled occasions and formality, keyed by product.
func readFitLabels(t *testing.T, db *sql.DB) map[uuid.UUID]occasionFit {
	t.Helper()

	rows, err := db.QueryContext(context.Background(), `
		SELECT id, COALESCE(attributes->'tags'->'occasions', '[]'), COALESCE(attributes->'tags'->'formality', '[]')
		FROM products
		WHERE active
	`)
	if err != nil {
		t.Fatalf("read fit labels: %v", err)
	}
	defer func() { _ = rows.Close() }()
	labels := map[uuid.UUID]occasionFit{}
	for rows.Next() {
		var id uuid.UUID
		var occasions, formality []byte
		if err := rows.Scan(&id, &occasions, &formality); err != nil {
			t.Fatalf("scan fit labels: %v", err)
		}
		var fit occasionFit
		if err := json.Unmarshal(occasions, &fit.Occasions); err != nil {
			t.Fatalf("parse occasions of %s: %v", id, err)
		}
		if err := json.Unmarshal(formality, &fit.Formality); err != nil {
			t.Fatalf("parse formality of %s: %v", id, err)
		}
		labels[id] = fit
	}
	if err := rows.Err(); err != nil {
		t.Fatalf("iterate fit labels: %v", err)
	}
	return labels
}

func describeCatalog(t *testing.T, db *sql.DB) string {
	t.Helper()

	rows, err := db.QueryContext(context.Background(), `
		SELECT slot::text, source::text, count(*)
		FROM products
		WHERE active AND embedding IS NOT NULL
		GROUP BY slot, source
		ORDER BY slot, source
	`)
	if err != nil {
		t.Fatalf("describe catalog: %v", err)
	}
	defer func() { _ = rows.Close() }()
	var counts []string
	total := 0
	for rows.Next() {
		var slot, source string
		var count int
		if err := rows.Scan(&slot, &source, &count); err != nil {
			t.Fatalf("scan catalog count: %v", err)
		}
		counts = append(counts, fmt.Sprintf("%d %s %s", count, source, slot))
		total += count
	}
	if err := rows.Err(); err != nil {
		t.Fatalf("iterate catalog counts: %v", err)
	}
	return fmt.Sprintf("%d active embedded products (%s)", total, strings.Join(counts, ", "))
}

// bestScores returns the rank-1 one-piece score and the rank-1 separates score, the average of the best top's and
// bottom's, as wearsOnePiece compares them before any bias.
func bestScores(t *testing.T, repo *repository.Repository, phrases embedder.Embedder, request onePieceEvalRequest) (onePiece, separates float64) {
	t.Helper()

	answers, err := llm.ExpandAnswers(context.Background(), &llmtest.Fake{Text: string(request.ExpandAnswersResponse)}, nil, "", true)
	if err != nil {
		t.Fatalf("%s: replay answer: %v", request.Name, err)
	}
	service := &recommendationService{repo: repo, embedder: phrases}
	best := func(slot models.ProductSlot, phrase string) float64 {
		_, products, err := service.searchSlot(context.Background(), slotSearch{name: slot, phrase: phrase}, answers.ExcludeTags, answers.NiceTags)
		if err != nil {
			t.Fatalf("%s: search %s: %v", request.Name, slot, err)
		}
		if len(products) == 0 {
			t.Fatalf("%s: no %s matched", request.Name, slot)
		}
		return products[0].Score
	}
	onePiece = best(models.SlotOnePiece, answers.Slots.OnePiece)
	separates = (best(models.SlotTop, answers.Slots.Top) + best(models.SlotBottom, answers.Slots.Bottom)) / 2
	return onePiece, separates
}

func countOnePieces(outfits []models.RecommendedOutfit) int {
	count := 0
	for _, outfit := range outfits {
		if outfit.Kind == models.OutfitOnePiece {
			count++
		}
	}
	return count
}

func countGroupOnePieces(fixture onePieceEvalFixture, outfitsByRequest [][]models.RecommendedOutfit, group onePieceEvalGroup) string {
	var onePieces, outfits int
	for r, request := range fixture.Requests {
		if request.Group == group {
			onePieces += countOnePieces(outfitsByRequest[r])
			outfits += len(outfitsByRequest[r])
		}
	}
	return fmt.Sprintf("%d/%d", onePieces, outfits)
}

func countRequests(fixture onePieceEvalFixture, group onePieceEvalGroup, matches func(r int) bool) string {
	var matched, total int
	for r, request := range fixture.Requests {
		if request.Group == group {
			total++
			if matches(r) {
				matched++
			}
		}
	}
	return fmt.Sprintf("%d/%d", matched, total)
}

// worseSwaps counts the outfits whose shape differs from baseline's at the same rank and fits the request worse than
// the baseline outfit did: a one-piece against the average of the top and bottom it replaced, or the other way around.
func worseSwaps(outfits, baseline []models.RecommendedOutfit, fit occasionFit, labels map[uuid.UUID]occasionFit) int {
	worse := 0
	for rank, outfit := range outfits {
		if rank >= len(baseline) || outfit.Kind == baseline[rank].Kind {
			continue
		}
		if outfitFit(outfit, fit, labels) < outfitFit(baseline[rank], fit, labels) {
			worse++
		}
	}
	return worse
}

// outfitFit is a one-piece's fitScore, or the average fitScore of the top and bottom.
func outfitFit(outfit models.RecommendedOutfit, fit occasionFit, labels map[uuid.UUID]occasionFit) float64 {
	if outfit.Kind == models.OutfitOnePiece {
		return float64(fitScore(labels[outfit.OnePiece.ID], fit))
	}
	var pieces []*models.ProductResponse
	for _, piece := range []*models.ProductResponse{outfit.Top, outfit.Bottom} {
		if piece != nil {
			pieces = append(pieces, piece)
		}
	}
	total := 0.0
	for _, piece := range pieces {
		total += float64(fitScore(labels[piece.ID], fit))
	}
	return total / float64(len(pieces))
}

// fitScore is 1 for a piece labeled with one of the request's occasions, plus 1 for one of its formality levels.
func fitScore(piece, request occasionFit) int {
	score := 0
	if slices.ContainsFunc(piece.Occasions, func(occasion string) bool { return slices.Contains(request.Occasions, occasion) }) {
		score++
	}
	if slices.ContainsFunc(piece.Formality, func(level string) bool { return slices.Contains(request.Formality, level) }) {
		score++
	}
	return score
}

// recordingLLM keeps the last answer, which is the one ExpandAnswers accepted, since it retries only a bad answer.
type recordingLLM struct {
	llm.Client
	lastResponse string
}

func (c *recordingLLM) Generate(ctx context.Context, req llm.Request) (llm.Response, error) {
	response, err := c.Client.Generate(ctx, req)
	c.lastResponse = response.Text
	return response, err
}

// recordingEmbedder is called from each slot's search goroutine, so embeddings is guarded by mu.
type recordingEmbedder struct {
	embedder.Embedder

	mu         sync.Mutex
	embeddings map[string][]float32
}

func (e *recordingEmbedder) EmbedText(ctx context.Context, text string) ([]float32, error) {
	embedding, err := e.Embedder.EmbedText(ctx, text)
	if err != nil {
		return nil, err
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	e.embeddings[text] = embedding
	return embedding, nil
}

type replayEmbedder struct {
	embedder.Embedder
	embeddings map[string][]float32
}

func (e *replayEmbedder) EmbedText(_ context.Context, text string) ([]float32, error) {
	embedding, ok := e.embeddings[text]
	if !ok {
		return nil, fmt.Errorf("no recorded embedding for %q; run TestRecordOnePieceEval again", text)
	}
	return embedding, nil
}
