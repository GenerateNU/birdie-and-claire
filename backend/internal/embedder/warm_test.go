package embedder

import (
	"context"
	"errors"
	"testing"
)

type warmRecorder struct {
	Embedder
	calls int
	err   error
}

func (r *warmRecorder) Warm(context.Context) error {
	r.calls++
	return r.err
}

func TestWarmUpWarmsTheEmbedderOnce(t *testing.T) {
	recorder := &warmRecorder{}
	WarmUp(context.Background(), recorder)
	if recorder.calls != 1 {
		t.Fatalf("Warm called %d times, want 1", recorder.calls)
	}
}

func TestWarmUpSwallowsAFailureSoTheBatchStillRuns(t *testing.T) {
	recorder := &warmRecorder{err: errors.New("modal is down")}
	WarmUp(context.Background(), recorder)
	if recorder.calls != 1 {
		t.Fatalf("Warm called %d times, want 1", recorder.calls)
	}
}
