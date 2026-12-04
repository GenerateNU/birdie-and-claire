package embedder

import (
	"context"
	"errors"
	"testing"
	"time"
)

type scriptedWarmEmbedder struct {
	warmErrors []error
	calls      int
	onWarm     func()
}

func (e *scriptedWarmEmbedder) EmbedText(context.Context, string) ([]float32, error) {
	return nil, errors.New("not used")
}

func (e *scriptedWarmEmbedder) EmbedImage(context.Context, string) ([]float32, error) {
	return nil, errors.New("not used")
}

func (e *scriptedWarmEmbedder) Warm(context.Context) error {
	e.calls++
	if e.onWarm != nil {
		e.onWarm()
	}
	if e.calls > len(e.warmErrors) {
		return nil
	}
	return e.warmErrors[e.calls-1]
}

func TestWarmWithRetrySucceedsFirstTry(t *testing.T) {
	client := &scriptedWarmEmbedder{}

	if err := WarmWithRetry(context.Background(), client, time.Millisecond); err != nil {
		t.Fatalf("WarmWithRetry: %v", err)
	}
	if client.calls != 1 {
		t.Errorf("made %d Warm calls, want 1", client.calls)
	}
}

func TestWarmWithRetrySucceedsAfterTimeout(t *testing.T) {
	client := &scriptedWarmEmbedder{warmErrors: []error{context.DeadlineExceeded}}

	if err := WarmWithRetry(context.Background(), client, time.Millisecond); err != nil {
		t.Fatalf("WarmWithRetry: %v", err)
	}
	if client.calls != 2 {
		t.Errorf("made %d Warm calls, want 2", client.calls)
	}
}

func TestWarmWithRetryReturnsErrorAfterAllAttempts(t *testing.T) {
	lastErr := errors.New("third timeout")
	client := &scriptedWarmEmbedder{warmErrors: []error{context.DeadlineExceeded, context.DeadlineExceeded, lastErr}}

	err := WarmWithRetry(context.Background(), client, time.Millisecond)
	if !errors.Is(err, lastErr) {
		t.Fatalf("got %v, want the last attempt's error", err)
	}
	if client.calls != warmAttempts {
		t.Errorf("made %d Warm calls, want %d", client.calls, warmAttempts)
	}
}

func TestWarmWithRetryStopsWhenContextCancelled(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	client := &scriptedWarmEmbedder{
		warmErrors: []error{context.DeadlineExceeded, context.DeadlineExceeded, context.DeadlineExceeded},
		onWarm:     cancel,
	}

	err := WarmWithRetry(ctx, client, time.Hour)
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("got %v, want context.Canceled", err)
	}
	if client.calls != 1 {
		t.Errorf("made %d Warm calls, want 1", client.calls)
	}
}
