package embedder

import (
	"context"
	"time"

	"birdie-and-claire/internal/log"
)

// WarmUp boots the embedder before a batch tool's first request. A cold Modal container can take longer than one
// request's timeout to load the model, so without it the first embed of a run can time out. A failure is logged, not
// returned: the batch's own requests still run and report their own errors.
func WarmUp(ctx context.Context, emb Embedder) {
	start := time.Now()
	if err := emb.Warm(ctx); err != nil {
		log.Warn(ctx, "embedder warm-up failed, continuing", "error", err)
		return
	}
	log.Info(ctx, "embedder warm", "elapsed_ms", time.Since(start).Milliseconds())
}
