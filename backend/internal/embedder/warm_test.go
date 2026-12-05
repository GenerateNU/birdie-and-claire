package embedder

import (
	"context"
	"errors"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"
)

type scriptedWarmEmbedder struct {
	warmErrors []error
	warmCalls  int
	embedCalls int
	onWarm     func()
}

func (e *scriptedWarmEmbedder) EmbedText(context.Context, string) ([]float32, error) {
	e.embedCalls++
	return []float32{1}, nil
}

func (e *scriptedWarmEmbedder) EmbedImage(context.Context, string) ([]float32, error) {
	e.embedCalls++
	return []float32{1}, nil
}

func (e *scriptedWarmEmbedder) Warm(context.Context) error {
	e.warmCalls++
	if e.onWarm != nil {
		e.onWarm()
	}
	if e.warmCalls > len(e.warmErrors) {
		return nil
	}
	return e.warmErrors[e.warmCalls-1]
}

func TestWarmWithRetrySucceedsFirstTry(t *testing.T) {
	client := &scriptedWarmEmbedder{}

	if err := warmWithRetry(context.Background(), client, time.Millisecond); err != nil {
		t.Fatalf("warmWithRetry: %v", err)
	}
	if client.warmCalls != 1 {
		t.Errorf("made %d Warm calls, want 1", client.warmCalls)
	}
}

func TestWarmWithRetryRetriesTransientErrors(t *testing.T) {
	tests := []struct {
		name string
		err  error
	}{
		{"context deadline", context.DeadlineExceeded},
		{"os deadline", os.ErrDeadlineExceeded},
		{"5xx", &statusCodeError{code: http.StatusServiceUnavailable, err: errors.New("embedder: 503")}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			client := &scriptedWarmEmbedder{warmErrors: []error{tt.err}}

			if err := warmWithRetry(context.Background(), client, time.Millisecond); err != nil {
				t.Fatalf("warmWithRetry: %v", err)
			}
			if client.warmCalls != 2 {
				t.Errorf("made %d Warm calls, want 2", client.warmCalls)
			}
		})
	}
}

func TestWarmWithRetryFailsAtOnceOnPermanentErrors(t *testing.T) {
	tests := []struct {
		name string
		err  error
	}{
		{"401 wrong key", &statusCodeError{code: http.StatusUnauthorized, err: errors.New("embedder: 401")}},
		{"404 wrong url", &statusCodeError{code: http.StatusNotFound, err: errors.New("embedder: 404")}},
		{"connection refused", errors.New("dial tcp: connection refused")},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			client := &scriptedWarmEmbedder{warmErrors: []error{tt.err}}

			err := warmWithRetry(context.Background(), client, time.Millisecond)
			if !errors.Is(err, tt.err) {
				t.Fatalf("got %v, want %v", err, tt.err)
			}
			if client.warmCalls != 1 {
				t.Errorf("made %d Warm calls, want 1", client.warmCalls)
			}
		})
	}
}

func TestWarmWithRetryRetriesModalClientTimeout(t *testing.T) {
	client := newTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		<-r.Context().Done()
	})
	client.(*modalClient).http.Timeout = 10 * time.Millisecond

	err := warmWithRetry(context.Background(), client, time.Millisecond)
	if !strings.HasPrefix(err.Error(), "could not reach the embedder after 3 attempts") {
		t.Fatalf("got %v, want the all-attempts-failed error", err)
	}
}

func TestWarmWithRetryReturnsErrorAfterAllAttempts(t *testing.T) {
	lastErr := &statusCodeError{code: http.StatusBadGateway, err: errors.New("embedder: 502")}
	client := &scriptedWarmEmbedder{warmErrors: []error{context.DeadlineExceeded, context.DeadlineExceeded, lastErr}}

	err := warmWithRetry(context.Background(), client, time.Millisecond)
	if !errors.Is(err, lastErr) {
		t.Fatalf("got %v, want the last attempt's error", err)
	}
	want := "could not reach the embedder after 3 attempts; this may be a transient failure, so try again: embedder: 502"
	if err.Error() != want {
		t.Errorf("got %q, want %q", err, want)
	}
	if client.warmCalls != warmAttempts {
		t.Errorf("made %d Warm calls, want %d", client.warmCalls, warmAttempts)
	}
}

func TestWarmWithRetryStopsWhenContextCancelled(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	client := &scriptedWarmEmbedder{
		warmErrors: []error{context.DeadlineExceeded, context.DeadlineExceeded, context.DeadlineExceeded},
		onWarm:     cancel,
	}

	err := warmWithRetry(ctx, client, time.Hour)
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("got %v, want context.Canceled", err)
	}
	if client.warmCalls != 1 {
		t.Errorf("made %d Warm calls, want 1", client.warmCalls)
	}
}

func TestWarmingEmbedderDoesNotWarmUntilEmbed(t *testing.T) {
	client := &scriptedWarmEmbedder{}

	_ = NewWarmingEmbedder(client, time.Millisecond)

	if client.warmCalls != 0 {
		t.Errorf("made %d Warm calls, want 0", client.warmCalls)
	}
}

func TestWarmingEmbedderWarmsOnceBeforeEmbedding(t *testing.T) {
	client := &scriptedWarmEmbedder{}
	lazy := NewWarmingEmbedder(client, time.Millisecond)

	if _, err := lazy.EmbedText(context.Background(), "red dress"); err != nil {
		t.Fatalf("EmbedText: %v", err)
	}
	if _, err := lazy.EmbedImage(context.Background(), "https://example.com/shirt.jpg"); err != nil {
		t.Fatalf("EmbedImage: %v", err)
	}
	if client.warmCalls != 1 {
		t.Errorf("made %d Warm calls, want 1", client.warmCalls)
	}
	if client.embedCalls != 2 {
		t.Errorf("made %d embed calls, want 2", client.embedCalls)
	}
}

func TestWarmingEmbedderKeepsWarmFailure(t *testing.T) {
	warmErr := &statusCodeError{code: http.StatusUnauthorized, err: errors.New("embedder: 401")}
	client := &scriptedWarmEmbedder{warmErrors: []error{warmErr}}
	lazy := NewWarmingEmbedder(client, time.Millisecond)

	for range 2 {
		if _, err := lazy.EmbedText(context.Background(), "red dress"); !errors.Is(err, warmErr) {
			t.Fatalf("got %v, want the warm error", err)
		}
	}
	if client.warmCalls != 1 {
		t.Errorf("made %d Warm calls, want 1", client.warmCalls)
	}
	if client.embedCalls != 0 {
		t.Errorf("made %d embed calls, want 0", client.embedCalls)
	}
}
