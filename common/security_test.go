package common

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gofiber/fiber/v2"
)

func newLimitedApp(max int) *fiber.App {
	app := fiber.New()
	app.Use(NewRateLimiter(max, time.Minute))
	app.Get("/", func(c *fiber.Ctx) error {
		return c.SendString("ok")
	})
	return app
}

func TestNewRateLimiterBlocksExcessRequests(t *testing.T) {
	app := newLimitedApp(2)

	for attempt := 1; attempt <= 2; attempt++ {
		resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/", nil))
		if err != nil {
			t.Fatalf("request %d failed: %v", attempt, err)
		}
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("request %d: expected 200, got %d", attempt, resp.StatusCode)
		}
	}

	resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/", nil))
	if err != nil {
		t.Fatalf("limited request failed: %v", err)
	}
	if resp.StatusCode != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d", resp.StatusCode)
	}

	var body map[string]string
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		t.Fatalf("decode error envelope: %v", err)
	}
	if body["error"] != "Too many requests. Please try again later." {
		t.Fatalf("unexpected error body: %#v", body)
	}
}

func TestNewRateLimiterKeysByClientIP(t *testing.T) {
	app := newLimitedApp(1)

	request := func(ip string) int {
		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.Header.Set("X-Real-IP", ip)
		resp, err := app.Test(req)
		if err != nil {
			t.Fatalf("request from %s failed: %v", ip, err)
		}
		return resp.StatusCode
	}

	if status := request("203.0.113.10"); status != http.StatusOK {
		t.Fatalf("first client: expected 200, got %d", status)
	}
	if status := request("198.51.100.20"); status != http.StatusOK {
		t.Fatalf("second client: expected 200, got %d", status)
	}
	if status := request("203.0.113.10"); status != http.StatusTooManyRequests {
		t.Fatalf("repeat client: expected 429, got %d", status)
	}
}

func TestClientIP(t *testing.T) {
	app := fiber.New()
	app.Get("/", func(c *fiber.Ctx) error {
		return c.SendString(ClientIP(c))
	})

	tests := []struct {
		name       string
		realIP     string
		forwarded  string
		wantClient string
	}{
		{
			name:       "prefers X-Real-IP",
			realIP:     "203.0.113.7",
			forwarded:  "198.51.100.4, 10.0.0.1",
			wantClient: "203.0.113.7",
		},
		{
			name:       "falls back to the first forwarded hop",
			forwarded:  "198.51.100.4, 10.0.0.1",
			wantClient: "198.51.100.4",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			if tt.realIP != "" {
				req.Header.Set("X-Real-IP", tt.realIP)
			}
			if tt.forwarded != "" {
				req.Header.Set("X-Forwarded-For", tt.forwarded)
			}

			resp, err := app.Test(req)
			if err != nil {
				t.Fatalf("request failed: %v", err)
			}
			if resp.StatusCode != http.StatusOK {
				t.Fatalf("expected 200, got %d", resp.StatusCode)
			}

			body, err := io.ReadAll(resp.Body)
			if err != nil {
				t.Fatalf("read body: %v", err)
			}
			if got := string(body); got != tt.wantClient {
				t.Fatalf("expected client IP %q, got %q", tt.wantClient, got)
			}
		})
	}
}

func TestCORSOrigins(t *testing.T) {
	t.Run("defaults to a wildcard", func(t *testing.T) {
		t.Setenv("CORS_ORIGINS", "")
		if got := CORSOrigins(); got != "*" {
			t.Fatalf("expected %q, got %q", "*", got)
		}
	})

	t.Run("uses the configured origin list", func(t *testing.T) {
		t.Setenv("CORS_ORIGINS", " https://a.example.com , https://b.example.com ")
		if got := CORSOrigins(); got != "https://a.example.com , https://b.example.com" {
			t.Fatalf("unexpected origins: %q", got)
		}
	})
}
