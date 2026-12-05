package embedder

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"sync"
	"time"
)

const warmAttempts = 3

type warmingEmbedder struct {
	client    Embedder
	retryWait time.Duration
	once      sync.Once
	warmErr   error
}

// NewWarmingEmbedder wraps client in an Embedder that warms it before its first embed
// call, so a run with nothing to embed never boots the Modal container. The
// first warm's result is kept: if it fails, every later call returns that
// error instead of warming again.
func NewWarmingEmbedder(client Embedder, retryWait time.Duration) Embedder {
	return &warmingEmbedder{client: client, retryWait: retryWait}
}

func (w *warmingEmbedder) EmbedText(ctx context.Context, text string) ([]float32, error) {
	if err := w.Warm(ctx); err != nil {
		return nil, err
	}
	return w.client.EmbedText(ctx, text)
}

func (w *warmingEmbedder) EmbedImage(ctx context.Context, imageURL string) ([]float32, error) {
	if err := w.Warm(ctx); err != nil {
		return nil, err
	}
	return w.client.EmbedImage(ctx, imageURL)
}

func (w *warmingEmbedder) Warm(ctx context.Context) error {
	w.once.Do(func() {
		w.warmErr = warmWithRetry(ctx, w.client, w.retryWait)
	})
	return w.warmErr
}

// warmWithRetry retries only transient failures. A cold boot can outlast one
// Warm's request timeout and keeps going after the client gives up, so a later
// attempt can find the container ready. A wrong key or URL fails at once.
func warmWithRetry(ctx context.Context, client Embedder, wait time.Duration) error {
	var err error
	for attempt := 1; attempt <= warmAttempts; attempt++ {
		err = client.Warm(ctx)
		if err == nil {
			return nil
		}
		if !isTransient(err) {
			return err
		}
		if attempt == warmAttempts {
			break
		}
		select {
		case <-ctx.Done():
			return fmt.Errorf("embedder: warm: %w", ctx.Err())
		case <-time.After(wait):
		}
	}
	return fmt.Errorf("could not reach the embedder after %d attempts; this may be a transient failure, so try again: %w", warmAttempts, err)
}

func isTransient(err error) bool {
	if errors.Is(err, context.DeadlineExceeded) || errors.Is(err, os.ErrDeadlineExceeded) {
		return true
	}
	var statusErr *statusCodeError
	return errors.As(err, &statusErr) && statusErr.code >= http.StatusInternalServerError
}
