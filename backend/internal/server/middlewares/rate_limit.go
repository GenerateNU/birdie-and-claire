package middlewares

import (
	"time"

	"birdie-and-claire/internal/auth"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/limiter"
)

const (
	recommendRateLimitMax    = 5
	recommendRateLimitWindow = time.Minute
)

// rateLimitRecommend caps each user's outfit generations, since every one calls
// the LLM and the embedder. It must run after the auth middleware, which puts
// the user ID it keys on into the context. The count lives in this process's
// memory, so several API instances would each allow the full limit.
func rateLimitRecommend() fiber.Handler {
	return limiter.New(limiter.Config{
		Max:               recommendRateLimitMax,
		Expiration:        recommendRateLimitWindow,
		LimiterMiddleware: limiter.SlidingWindow{},
		KeyGenerator: func(c fiber.Ctx) string {
			return auth.UserID(c.Context()).String()
		},
		LimitReached: func(c fiber.Ctx) error {
			return c.Status(fiber.StatusTooManyRequests).
				JSON(huma.Error429TooManyRequests("too many outfit requests, try again in a minute"), auth.ProblemJSON)
		},
	})
}
