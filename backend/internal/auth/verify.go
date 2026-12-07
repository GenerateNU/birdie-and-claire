package auth

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"golang.org/x/time/rate"

	"birdie-and-claire/internal/config"
)

const (
	// how often the keys are re-downloaded in the background
	refreshInterval = 15 * time.Minute
	// how often a token with an unknown key may trigger a re-download
	unknownKeyRetry = 60 * time.Second
	// how long a request waits for that re-download before failing
	unknownKeyWaitMax = 5 * time.Second
	// how much clock difference with Supabase is allowed
	clockLeeway = 30 * time.Second
)

// ErrInvalidToken is returned for any bad token, so callers can answer 401 without telling the
// causes apart.
var ErrInvalidToken = errors.New("invalid token")

// Verifier checks Supabase access tokens against the project's public keys.
type Verifier struct {
	keys   keyfunc.Keyfunc
	parser *jwt.Parser
}

// NewVerifier downloads the public keys and keeps them refreshed until ctx ends.
func NewVerifier(ctx context.Context, cfg config.SupabaseConfig) (*Verifier, error) {
	keys, err := keyfunc.NewDefaultOverrideCtx(ctx, []string{cfg.JWKSURL()}, keyfunc.Override{
		RefreshInterval:   refreshInterval,
		RefreshUnknownKID: rate.NewLimiter(rate.Every(unknownKeyRetry), 1),
		RateLimitWaitMax:  unknownKeyWaitMax,
	})
	if err != nil {
		return nil, fmt.Errorf("auth: create key set: %w", err)
	}

	v := &Verifier{
		keys: keys,
		// token must come from our project, be for a logged-in user, use ES256, and expire
		parser: jwt.NewParser(
			jwt.WithIssuer(cfg.Issuer()),
			jwt.WithAudience("authenticated"),
			jwt.WithValidMethods([]string{"ES256"}),
			jwt.WithExpirationRequired(),
			jwt.WithLeeway(clockLeeway),
		),
	}

	// keeps running without keys, since keyfunc keeps retrying in the background
	if !v.KeysLoaded(ctx) {
		slog.WarnContext(ctx, "auth: started without signing keys, every token will be rejected until they load", "url", cfg.JWKSURL())
	}

	return v, nil
}

// Verify returns the user ID in a valid token, or an error wrapping ErrInvalidToken.
func (v *Verifier) Verify(token string) (uuid.UUID, error) {
	var claims jwt.RegisteredClaims
	if _, err := v.parser.ParseWithClaims(token, &claims, v.keys.Keyfunc); err != nil {
		return uuid.Nil, fmt.Errorf("%w: %w", ErrInvalidToken, err)
	}

	userID, err := uuid.Parse(claims.Subject)
	if err != nil {
		return uuid.Nil, fmt.Errorf("%w: sub claim is not a UUID: %w", ErrInvalidToken, err)
	}

	return userID, nil
}

// KeysLoaded reports whether at least one public key has been downloaded.
func (v *Verifier) KeysLoaded(ctx context.Context) bool {
	loaded, err := v.keys.Storage().KeyReadAll(ctx)
	return err == nil && len(loaded) > 0
}
