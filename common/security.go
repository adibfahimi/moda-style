package common

import (
	"os"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/limiter"
)

// ClientIP resolves the address a request should be attributed to.
//
// Nginx sets X-Real-IP to the connecting client and overwrites any inbound
// value, so it is preferred over X-Forwarded-For (which appends the gateway's
// own hop and may contain client-supplied entries). Falling back to Fiber's
// remote address keeps direct/local calls working.
func ClientIP(c *fiber.Ctx) string {
	if ip := strings.TrimSpace(c.Get("X-Real-IP")); ip != "" {
		return ip
	}

	if forwarded := c.Get("X-Forwarded-For"); forwarded != "" {
		if ip := strings.TrimSpace(strings.Split(forwarded, ",")[0]); ip != "" {
			return ip
		}
	}

	return c.IP()
}

// NewRateLimiter returns middleware that allows at most max requests per client
// within expiration and answers excess requests with the shared 429 JSON error
// envelope instead of Fiber's plain-text default.
func NewRateLimiter(max int, expiration time.Duration) fiber.Handler {
	return limiter.New(limiter.Config{
		Max:          max,
		Expiration:   expiration,
		KeyGenerator: ClientIP,
		LimitReached: func(c *fiber.Ctx) error {
			return SendErrorResponse(c, fiber.StatusTooManyRequests, "Too many requests. Please try again later.")
		},
	})
}

// CORSOrigins returns the value used for Fiber's AllowOrigins setting.
//
// It defaults to "*" so local development and the Docker stack work without
// extra configuration. Production deployments should set CORS_ORIGINS to a
// comma-separated list of trusted origins, e.g.
// "https://moda.example.com,https://admin.moda.example.com".
func CORSOrigins() string {
	if origins := strings.TrimSpace(os.Getenv("CORS_ORIGINS")); origins != "" {
		return origins
	}
	return "*"
}
