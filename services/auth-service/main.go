package main

import (
	"time"

	"github.com/adibfahimi/moda-style/common"
	"github.com/adibfahimi/moda-style/services/auth-service/database"
	"github.com/adibfahimi/moda-style/services/auth-service/handlers"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
)

func main() {
	common.HandleHealthcheckFlag(8001)

	database.Connect()
	database.Migrate()

	app := fiber.New()

	app.Use(common.RequestID())
	app.Use(common.RequestLogger())

	app.Use(cors.New(cors.Config{
		AllowOrigins: common.CORSOrigins(),
		AllowHeaders: "Origin, Content-Type, Accept, Authorization",
	}))

	app.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{"status": "ok"})
	})

	api := app.Group("/api/v1")

	// Credential endpoints share one limiter so a caller cannot spread guesses
	// across login, registration and password reset. Ten attempts per minute
	// and IP is generous for humans but stops scripted brute force.
	authLimiter := common.NewRateLimiter(10, time.Minute)

	auth := api.Group("/auth")
	auth.Post("/register", authLimiter, handlers.Register)
	auth.Post("/login", authLimiter, handlers.Login)
	auth.Get("/profile", common.RequireAuth, handlers.GetProfile)
	auth.Patch("/profile", common.RequireAuth, handlers.UpdateProfile)
	auth.Put("/password", common.RequireAuth, authLimiter, handlers.ChangePassword)
	auth.Post("/reset-password", authLimiter, handlers.ResetPassword)
	auth.Post("/reset-password/confirm", authLimiter, handlers.ConfirmPasswordReset)

	common.ListenAndShutdown(app, ":8001")
}
