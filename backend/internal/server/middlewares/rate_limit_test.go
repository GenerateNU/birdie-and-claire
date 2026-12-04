package middlewares

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/config"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gofiber/fiber/v3"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

const testKeyID = "test-key"

// rateLimitApp runs the real middleware chain from Setup, with tokens checked
// against a local JWKS server, so the tests fail if Setup stops registering the
// limiter or registers it ahead of auth. It returns a function that signs a
// token for a user.
func rateLimitApp(t *testing.T) (*fiber.App, func(uuid.UUID) string) {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatalf("generate key: %v", err)
	}
	publicKey, err := key.PublicKey.Bytes()
	if err != nil {
		t.Fatalf("encode public key: %v", err)
	}
	// Bytes is the uncompressed point: 0x04, then 32 bytes of X and 32 of Y.
	jwks := map[string]any{"keys": []map[string]string{{
		"kty": "EC",
		"crv": "P-256",
		"alg": "ES256",
		"use": "sig",
		"kid": testKeyID,
		"x":   base64.RawURLEncoding.EncodeToString(publicKey[1:33]),
		"y":   base64.RawURLEncoding.EncodeToString(publicKey[33:]),
	}}}
	jwksServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(jwks); err != nil {
			t.Errorf("write JWKS: %v", err)
		}
	}))
	t.Cleanup(jwksServer.Close)

	supabase := config.SupabaseConfig{URL: jwksServer.URL}
	verifier, err := auth.NewVerifier(t.Context(), supabase)
	if err != nil {
		t.Fatalf("create verifier: %v", err)
	}

	app := fiber.New()
	Setup(app, verifier)
	app.Post("/api/v1/recommend", func(c fiber.Ctx) error { return c.SendStatus(fiber.StatusOK) })

	signToken := func(userID uuid.UUID) string {
		token := jwt.NewWithClaims(jwt.SigningMethodES256, jwt.RegisteredClaims{
			Issuer:    supabase.Issuer(),
			Subject:   userID.String(),
			Audience:  jwt.ClaimStrings{"authenticated"},
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		})
		token.Header["kid"] = testKeyID
		signed, err := token.SignedString(key)
		if err != nil {
			t.Fatalf("sign token: %v", err)
		}
		return signed
	}
	return app, signToken
}

func postRecommend(t *testing.T, app *fiber.App, token string) *http.Response {
	t.Helper()
	request := httptest.NewRequest(http.MethodPost, "/api/v1/recommend", nil)
	request.Header.Set(fiber.HeaderAuthorization, "Bearer "+token)
	response, err := app.Test(request)
	if err != nil {
		t.Fatalf("send request: %v", err)
	}
	t.Cleanup(func() {
		if err := response.Body.Close(); err != nil {
			t.Errorf("close body: %v", err)
		}
	})
	return response
}

func TestRateLimitRecommendRejectsTheRequestPastTheLimit(t *testing.T) {
	app, signToken := rateLimitApp(t)
	token := signToken(uuid.New())

	for attempt := range recommendRateLimitMax {
		if response := postRecommend(t, app, token); response.StatusCode != http.StatusOK {
			t.Fatalf("request %d status = %d, want %d", attempt+1, response.StatusCode, http.StatusOK)
		}
	}

	response := postRecommend(t, app, token)
	if response.StatusCode != http.StatusTooManyRequests {
		t.Fatalf("status = %d, want %d", response.StatusCode, http.StatusTooManyRequests)
	}
	if contentType := response.Header.Get(fiber.HeaderContentType); contentType != auth.ProblemJSON {
		t.Fatalf("content type = %q, want %q", contentType, auth.ProblemJSON)
	}
	if response.Header.Get(fiber.HeaderRetryAfter) == "" {
		t.Fatal("Retry-After header is missing")
	}
	var problem huma.ErrorModel
	if err := json.NewDecoder(response.Body).Decode(&problem); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if problem.Status != http.StatusTooManyRequests {
		t.Fatalf("body status = %d, want %d", problem.Status, http.StatusTooManyRequests)
	}
}

func TestRateLimitRecommendCountsEachUserSeparately(t *testing.T) {
	app, signToken := rateLimitApp(t)
	limitedToken := signToken(uuid.New())

	for range recommendRateLimitMax + 1 {
		postRecommend(t, app, limitedToken)
	}

	if response := postRecommend(t, app, signToken(uuid.New())); response.StatusCode != http.StatusOK {
		t.Fatalf("other user's status = %d, want %d", response.StatusCode, http.StatusOK)
	}
}
