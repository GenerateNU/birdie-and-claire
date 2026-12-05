package tests

import (
	"bytes"
	"context"
	"database/sql"
	"errors"
	"image"
	"image/png"
	"io/fs"
	"slices"
	"strings"
	"testing"
	"testing/fstest"

	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/services"
	"birdie-and-claire/internal/storage"

	"github.com/google/uuid"
)

var errEmbedderDown = errors.New("embedder unavailable")

// fakeObjectStore records the keys the loader uploads. The loader calls only PutObject and PublicURL, so the embedded
// nil interface panics if it starts calling anything else.
type fakeObjectStore struct {
	storage.ObjectStore
	keys []string
}

func (s *fakeObjectStore) PutObject(_ context.Context, key, _ string, _ []byte) error {
	s.keys = append(s.keys, key)
	return nil
}

func (s *fakeObjectStore) PublicURL(key string) string {
	return "https://objects.test/" + key
}

// publishedObjectStore links keys to a base URL. It has no PutObject, so the embedded nil interface panics if
// LoadPublished uploads anything.
type publishedObjectStore struct {
	storage.ObjectStore
}

func (publishedObjectStore) PublicURL(key string) string {
	return "https://published.test/" + key
}

// basicsEmbedder records each text it embeds, and fails the first time it is asked to embed failOn.
type basicsEmbedder struct {
	failOn string
	failed bool
	texts  []string
}

func (e *basicsEmbedder) EmbedText(_ context.Context, text string) ([]float32, error) {
	if text == e.failOn && !e.failed {
		e.failed = true
		return nil, errEmbedderDown
	}
	e.texts = append(e.texts, text)
	return productEmbedding(0), nil
}

func (e *basicsEmbedder) EmbedImage(context.Context, string) ([]float32, error) {
	return productEmbedding(1), nil
}

func (e *basicsEmbedder) Warm(context.Context) error { return nil }

// newLoaderBasic returns a basic with a fresh ID and deletes its product when the test ends.
func newLoaderBasic(t *testing.T, db *sql.DB, name string) models.Basic {
	t.Helper()

	pants := "pants"
	basic := models.Basic{
		ID:          uuid.New(),
		Name:        name,
		ProductType: "Jeans",
		Slot:        models.SlotBottom,
		Source:      models.SourceBasic,
		SourceURL:   "generated:openai",
		ProductAttributes: models.ProductAttributes{
			ProductTarget: "women",
			BottomType:    &pants,
			Tags: models.ProductTags{
				Colors: []string{"blue"}, Formality: []string{"casual"}, Occasions: []string{"everyday"}, Season: []string{"summer"},
				Pattern: []string{"solid"}, Fabric: []string{"denim"}, Fit: []string{"regular"},
			},
		},
	}
	basic.ImageFile = basic.ID.String() + ".png"
	t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM products WHERE id = $1`, basic.ID) })
	return basic
}

// basicImages holds a small transparent PNG for each basic.
func basicImages(t *testing.T, basics ...models.Basic) fstest.MapFS {
	t.Helper()

	var encoded bytes.Buffer
	if err := png.Encode(&encoded, image.NewNRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatalf("encode test PNG: %v", err)
	}
	images := fstest.MapFS{}
	for _, basic := range basics {
		images[basic.ImageFile] = &fstest.MapFile{Data: encoded.Bytes()}
	}
	return images
}

func runBasicsLoader(db *sql.DB, store *fakeObjectStore, emb *basicsEmbedder, basics []models.Basic, images fs.FS) error {
	loader := services.NewBasicsLoaderService(repository.New(db), store, emb)
	return loader.Load(context.Background(), basics, images)
}

// storedEmbeddingHash reports the basic's embedding hash, and false when the basic has no product row.
func storedEmbeddingHash(t *testing.T, db *sql.DB, id uuid.UUID) (*string, bool) {
	t.Helper()

	var hash *string
	err := db.QueryRow(`SELECT embedding_hash FROM products WHERE id = $1`, id).Scan(&hash)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, false
	}
	if err != nil {
		t.Fatalf("read embedding hash of %s: %v", id, err)
	}
	return hash, true
}

func TestBasicsLoaderStopsAtAnEmbedderFailure(t *testing.T) {
	db := openTestDB(t)
	failing := newLoaderBasic(t, db, "Failing Jeans")
	next := newLoaderBasic(t, db, "Next Jeans")
	store := &fakeObjectStore{}
	emb := &basicsEmbedder{failOn: failing.Name}

	err := runBasicsLoader(db, store, emb, []models.Basic{failing, next}, basicImages(t, failing, next))
	if !errors.Is(err, errEmbedderDown) {
		t.Fatalf("Load error = %v, want %v", err, errEmbedderDown)
	}

	if hash, exists := storedEmbeddingHash(t, db, failing.ID); !exists || hash != nil {
		t.Errorf("failed basic: exists = %t, embedding hash = %v, want a row with no hash", exists, hash)
	}
	if _, exists := storedEmbeddingHash(t, db, next.ID); exists {
		t.Error("the basic after the failure was loaded, want the load to stop")
	}
	for _, key := range store.keys {
		if strings.Contains(key, next.ID.String()) {
			t.Errorf("uploaded %s for the basic after the failure", key)
		}
	}
}

func TestBasicsLoaderRerunRetriesOnlyTheFailedBasic(t *testing.T) {
	db := openTestDB(t)
	loaded := newLoaderBasic(t, db, "Loaded Jeans")
	failing := newLoaderBasic(t, db, "Failing Jeans")
	after := newLoaderBasic(t, db, "After Jeans")
	basics := []models.Basic{loaded, failing, after}
	images := basicImages(t, basics...)
	emb := &basicsEmbedder{failOn: failing.Name}

	if err := runBasicsLoader(db, &fakeObjectStore{}, emb, basics, images); !errors.Is(err, errEmbedderDown) {
		t.Fatalf("first Load error = %v, want %v", err, errEmbedderDown)
	}

	emb.texts = nil
	if err := runBasicsLoader(db, &fakeObjectStore{}, emb, basics, images); err != nil {
		t.Fatalf("rerun Load: %v", err)
	}
	if want := []string{failing.Name, after.Name}; !slices.Equal(emb.texts, want) {
		t.Errorf("rerun embedded %q, want %q", emb.texts, want)
	}
	for _, basic := range basics {
		if hash, _ := storedEmbeddingHash(t, db, basic.ID); hash == nil {
			t.Errorf("%s has no embedding hash after the rerun", basic.Name)
		}
	}
}

func TestBasicsLoaderReportsAMissingImage(t *testing.T) {
	db := openTestDB(t)
	basic := newLoaderBasic(t, db, "Imageless Jeans")
	store := &fakeObjectStore{}
	emb := &basicsEmbedder{}

	err := runBasicsLoader(db, store, emb, []models.Basic{basic}, fstest.MapFS{})
	if !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("Load error = %v, want one wrapping %v", err, fs.ErrNotExist)
	}
	if _, exists := storedEmbeddingHash(t, db, basic.ID); exists {
		t.Error("the basic was added without its image")
	}
	if len(store.keys) != 0 || len(emb.texts) != 0 {
		t.Errorf("uploaded %q and embedded %q, want neither", store.keys, emb.texts)
	}
}

func TestBasicsLoaderLoadsPublishedImagesWithoutUploading(t *testing.T) {
	db := openTestDB(t)
	basic := newLoaderBasic(t, db, "Published Jeans")
	store := publishedObjectStore{}
	emb := &basicsEmbedder{}
	loader := services.NewBasicsLoaderService(repository.New(db), store, emb)

	if err := loader.LoadPublished(context.Background(), []models.Basic{basic}); err != nil {
		t.Fatalf("LoadPublished: %v", err)
	}
	if hash, _ := storedEmbeddingHash(t, db, basic.ID); hash == nil {
		t.Error("the basic has no embedding hash, want it embedded")
	}
	var imageURL string
	if err := db.QueryRow(`SELECT url FROM product_images WHERE product_id = $1`, basic.ID).Scan(&imageURL); err != nil {
		t.Fatalf("read image URL: %v", err)
	}
	if want := store.PublicURL("basics/" + basic.ID.String() + ".png"); imageURL != want {
		t.Errorf("image URL = %q, want %q", imageURL, want)
	}

	emb.texts = nil
	if err := loader.LoadPublished(context.Background(), []models.Basic{basic}); err != nil {
		t.Fatalf("rerun LoadPublished: %v", err)
	}
	if len(emb.texts) != 0 {
		t.Errorf("rerun embedded %q, want nothing", emb.texts)
	}
}

// newLoaderTop returns newLoaderBasic's basic as a top with the given secondary type, nil for not labeled.
func newLoaderTop(t *testing.T, db *sql.DB, name string, secondaryType *string) models.Basic {
	t.Helper()

	basic := newLoaderBasic(t, db, name)
	basic.Slot = models.SlotTop
	basic.ProductType = "Jackets"
	basic.BottomType = nil
	basic.SecondaryType = secondaryType
	return basic
}

// basicSecondaryType reports the basic's secondary_type column, nil for NULL. Basics have no shopify_id, so the sync
// tests' storedSecondaryType cannot find them.
func basicSecondaryType(t *testing.T, db *sql.DB, id uuid.UUID) *string {
	t.Helper()

	var secondaryType *string
	if err := db.QueryRow(`SELECT secondary_type FROM products WHERE id = $1`, id).Scan(&secondaryType); err != nil {
		t.Fatalf("read secondary type of %s: %v", id, err)
	}
	return secondaryType
}

func TestBasicsLoaderStoresTheSecondaryType(t *testing.T) {
	db := openTestDB(t)
	jacket := newLoaderTop(t, db, "Test Denim Jacket", new("jacket"))
	plainTop := newLoaderTop(t, db, "Test White Tee", new(""))
	unlabeled := newLoaderTop(t, db, "Test Unlabeled Top", nil)
	basics := []models.Basic{jacket, plainTop, unlabeled}

	if err := runBasicsLoader(db, &fakeObjectStore{}, &basicsEmbedder{}, basics, basicImages(t, basics...)); err != nil {
		t.Fatalf("Load: %v", err)
	}
	if got := basicSecondaryType(t, db, jacket.ID); got == nil || *got != "jacket" {
		t.Errorf("jacket secondary_type = %v, want jacket", got)
	}
	// '' is a labeled plain top, which the Top card keeps; NULL would mean not labeled yet
	if got := basicSecondaryType(t, db, plainTop.ID); got == nil || *got != "" {
		t.Errorf("plain top secondary_type = %v, want an empty string", got)
	}
	if got := basicSecondaryType(t, db, unlabeled.ID); got != nil {
		t.Errorf("unlabeled top secondary_type = %q, want NULL", *got)
	}
}

func TestBasicsLoaderRerunUpdatesTheSecondaryType(t *testing.T) {
	db := openTestDB(t)
	emb := &basicsEmbedder{}
	// loaded before basics had a secondary type, as every basic in a database seeded earlier was
	coat := newLoaderTop(t, db, "Test Camel Trench", nil)
	images := basicImages(t, coat)

	if err := runBasicsLoader(db, &fakeObjectStore{}, emb, []models.Basic{coat}, images); err != nil {
		t.Fatalf("first Load: %v", err)
	}
	if got := basicSecondaryType(t, db, coat.ID); got != nil {
		t.Fatalf("secondary_type after the first load = %q, want NULL", *got)
	}
	updatedAt := productUpdatedAt(t, db, coat.ID)

	coat.SecondaryType = new("coat")
	if err := runBasicsLoader(db, &fakeObjectStore{}, emb, []models.Basic{coat}, images); err != nil {
		t.Fatalf("rerun Load: %v", err)
	}
	if got := basicSecondaryType(t, db, coat.ID); got == nil || *got != "coat" {
		t.Fatalf("secondary_type after the rerun = %v, want coat", got)
	}
	if !productUpdatedAt(t, db, coat.ID).After(updatedAt) {
		t.Errorf("updated_at did not move, so the rerun skipped the update")
	}
	// the name and image are unchanged, so the embedding stays and the embedder is not called again
	if len(emb.texts) != 1 {
		t.Errorf("embedded texts = %v, want only the first load's", emb.texts)
	}
}
