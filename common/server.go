package common

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/gofiber/fiber/v2/middleware/requestid"
)

// ShutdownTimeout bounds how long a service waits for in-flight requests after
// receiving SIGINT/SIGTERM before it is terminated.
const ShutdownTimeout = 10 * time.Second

// RequestID installs Fiber's request-id middleware. It reuses an inbound
// X-Request-ID (useful for cross-service tracing) or generates one, stores it in
// Locals and echoes it on the response.
func RequestID() fiber.Handler {
	return requestid.New()
}

// RequestLogger is the shared access-log middleware. Every line carries the
// request id so a log entry can be tied back to the response a client received.
func RequestLogger() fiber.Handler {
	return logger.New(logger.Config{
		Format: "[${time}] ${status} - ${method} ${path} (${latency}) request_id=${locals:requestid}\n",
	})
}

// ListenAndShutdown starts app on addr and blocks until it stops.
//
// On SIGINT/SIGTERM it stops accepting connections and gives in-flight requests
// up to ShutdownTimeout to finish (Fiber's graceful shutdown), which lets Docker
// and orchestrators redeploy without dropping traffic.
func ListenAndShutdown(app *fiber.App, addr string) {
	go func() {
		signals := make(chan os.Signal, 1)
		signal.Notify(signals, syscall.SIGINT, syscall.SIGTERM)
		sig := <-signals
		signal.Stop(signals)

		log.Printf("received %s, shutting down %s", sig, addr)
		ctx, cancel := context.WithTimeout(context.Background(), ShutdownTimeout)
		defer cancel()

		if err := app.ShutdownWithContext(ctx); err != nil {
			log.Printf("graceful shutdown failed: %v", err)
		}
	}()

	if err := app.Listen(addr); err != nil {
		log.Fatalf("failed to listen on %s: %v", addr, err)
	}
}
