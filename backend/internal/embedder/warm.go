package embedder

import (
	"context"
	"fmt"
	"time"

	"birdie-and-claire/internal/log"
)

const warmAttempts = 3

// WarmWithRetry calls Warm up to warmAttempts times, waiting between failures.
// A cold boot can outlast one Warm's request timeout and keeps going after the
// client gives up, so a later attempt can find the container ready.
func WarmWithRetry(ctx context.Context, client Embedder, wait time.Duration) error {
	var err error
	for attempt := 1; attempt <= warmAttempts; attempt++ {
		err = client.Warm(ctx)
		if err == nil {
			log.Debug(ctx, "embedder warm", "attempt", attempt)
			return nil
		}
		log.Warn(ctx, "embedder warm failed", "attempt", attempt, "of", warmAttempts, "error", err)
		if attempt == warmAttempts {
			break
		}
		select {
		case <-ctx.Done():
			return fmt.Errorf("embedder: warm: %w", ctx.Err())
		case <-time.After(wait):
		}
	}
	return fmt.Errorf("embedder: warm after %d attempts: %w", warmAttempts, err)
}
