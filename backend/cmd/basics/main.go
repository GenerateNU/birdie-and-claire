// Command basics loads data/basics.json into the products table, with each basic's PNG from the folder named by
// -images. It runs inside the API container, like cmd/sync, so it reads the same environment the server does. Run it
// from the backend directory, where data/basics.json lives.
//
// -bucket and -public-url upload the images to a bucket other than the app's S3_BUCKET and link them from that
// bucket's public URL. Pass both or neither: the public URL can't be derived from the bucket, because on Supabase it
// lives on a different host than the S3 endpoint.
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"syscall"
	"time"

	"birdie-and-claire/internal/config"
	"birdie-and-claire/internal/database"
	"birdie-and-claire/internal/embedder"
	"birdie-and-claire/internal/log"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/services"
	"birdie-and-claire/internal/storage"
)

const basicsFile = "data/basics.json"

func main() {
	if err := run(); err != nil {
		_, _ = fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	imagesDir := flag.String("images", "", "folder holding each basic's PNG")
	bucket := flag.String("bucket", "", "bucket to upload to instead of S3_BUCKET")
	publicURL := flag.String("public-url", "", "base URL objects in -bucket are read from")
	flag.Parse()
	if *imagesDir == "" || (*bucket == "") != (*publicURL == "") {
		return fmt.Errorf("usage: basics -images <folder> [-bucket <name> -public-url <url>]")
	}

	data, err := os.ReadFile(basicsFile)
	if err != nil {
		return fmt.Errorf("read %s: %w", basicsFile, err)
	}
	basics, err := services.ParseBasics(data)
	if err != nil {
		return err
	}

	cfg, err := config.Load()
	if err != nil {
		return err
	}
	log.Install(cfg.App.LogFormat)

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	db, err := database.Open(ctx, cfg.Database)
	if err != nil {
		return err
	}
	defer func() { _ = db.Close() }()

	if *bucket != "" {
		cfg.Storage.Bucket = *bucket
		cfg.Storage.PublicURL = *publicURL
	}
	store, err := storage.New(ctx, cfg.Storage)
	if err != nil {
		return err
	}
	embed := embedder.New(cfg.Embedder)
	if err := embedder.WarmWithRetry(ctx, embed, 5*time.Second); err != nil {
		return err
	}
	loader := services.NewBasicsLoaderService(repository.New(db), store, embed)
	return loader.Load(ctx, basics, os.DirFS(*imagesDir))
}
