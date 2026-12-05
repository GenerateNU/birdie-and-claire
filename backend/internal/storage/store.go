package storage

import "context"

type ObjectStore interface {
	PutObject(ctx context.Context, key, contentType string, body []byte) error
	PublicURL(key string) string
	HeadBucket(ctx context.Context) error
}
