# Architecture

This document describes how Moda Style is put together, the reasoning behind
the main design decisions, and where the seams are if you need to change them.

## Goals and non-goals

**Goals**

- Keep every service small enough that a new contributor can read it top‑to‑bottom.
- Reuse cross‑cutting concerns (auth, DB access, validation) through one module.
- Ship a realistic, end‑to‑end e‑commerce flow (browse → cart → checkout → order)
  without pulling in heavyweight infrastructure.

**Non-goals**

- Independent per‑service databases. Moda Style deliberately shares one
  PostgreSQL database (see [Shared database](#shared-database)).
- Event streaming / message queues. Services communicate through the database.
- Real payment processing. Payments are simulated behind a clear seam so a real
  provider (e.g. Stripe) can be dropped in later.

## Runtime topology

| Component         | Image / runtime         | Port | Notes                                      |
| ----------------- | ----------------------- | ---- | ------------------------------------------ |
| `postgres`        | `postgres:16-alpine`    | 5432 | Single source of truth for all data        |
| `auth-service`    | static Go binary        | 8001 | Stateless; the only JWT issuer             |
| `product-service` | static Go binary        | 8002 | Public read API                            |
| `cart-service`    | static Go binary        | 8003 | Authenticated                              |
| `admin-service`   | static Go binary        | 8004 | Serves `/uploads` for product images       |
| `order-service`   | static Go binary        | 8005 | Authenticated                              |
| `frontend`        | `nginx:alpine` + assets | 80   | SPA, history‑mode fallback to `index.html` |
| `nginx`           | `nginx:alpine`          | 80   | Public entrypoint, path‑based routing      |

Services are built from a shared Go **workspace** (`go.work`). Each service is a
separate Go module that depends on `github.com/adibfahimi/moda-style/common`.
The Dockerfiles build a static (`CGO_ENABLED=0`) binary and ship it in a
`scratch` image together with the CA bundle.

Because a `scratch` image has no shell, Compose cannot use `curl`/`wget` for
healthchecks. Every service therefore handles `--healthcheck` before opening a
database connection: it requests its own `GET /health` endpoint and exits 0 or 1
(`common.HandleHealthcheckFlag`). Compose marks the containers healthy only when
the service is actually listening, and Nginx waits for all of them.

## Shared database

All services open a connection to the same PostgreSQL database using
`common.ConnectDatabase`. Each service runs `AutoMigrate` for the models it
owns at startup:

| Service           | Owned tables                                      |
| ----------------- | ------------------------------------------------- |
| `auth-service`    | `users`                                           |
| `product-service` | `categories`, `products`, `sizes`, `reviews`      |
| `cart-service`    | `cart_items`, `wishlist_items`                    |
| `order-service`   | `orders`, `order_items`, `payment_transactions`   |
| `admin-service`   | `activity_logs`, `orders`, `order_items`          |

**Why one database?** It removes a whole class of distributed‑transaction and
data‑consistency problems for a catalogue/cart/order domain that is naturally
tightly coupled, and it lets one service join another's tables (for example the
cart service enriching cart rows with product names and prices) with no network
hop.

**Consequences to be aware of**

- Handler code in one service sometimes queries another service's tables
  directly (e.g. `cart-service` reads `products` and `sizes`). This is a
  deliberate, documented coupling.
- Schema ownership is social, not enforced. When you change a model, grep for
  raw queries against its table across `services/`.
- The admin service and order service both migrate `orders`/`order_items`. Keep
  their model definitions in sync.

The `common` module is the right home for anything that must stay consistent
across services; the duplicated table definitions are a known trade‑off tracked
as future work (see [Roadmap](#roadmap)).

The standalone `cmd/seed` module follows the same approach: it inserts demo
users, categories, products and sizes using its own copies of the table shapes,
so it does not depend on any service module or affect the service build graph. It
is idempotent, refuses to run in production without `SEED_CONFIRM=yes`, and is
invoked with `make seed` (through `GOWORK=off`, since it is not part of the Go
workspace).

## Authentication and authorisation

1. A client registers or logs in against `auth-service`.
2. `auth-service` signs a **JWT** (HS256) whose claims include `user_id`,
   `email`, `user_name` and `role`, expiring after 24 hours.
3. The client sends `Authorization: Bearer <token>` on subsequent requests.
4. Every service protects routes with `common.RequireAuth`, which verifies the
   signature with the shared `JWT_SECRET` and copies the claims into Fiber
   request `Locals`.
5. Admin routes add `common.RequireAdmin`, which rejects callers whose `role`
   claim is not `admin`.

Because verification is stateless, the services never call each other to
authenticate a request — they only need the shared secret.

Registration, login and password-reset requests share an in-memory rate limiter
(10 attempts per minute per client IP). Nginx forwards the client address in
`X-Real-IP`, which `common.ClientIP` prefers over the client-appendable
`X-Forwarded-For`. Allowed browser origins come from `CORS_ORIGINS`; it defaults
to `*` for local development and should be an explicit list in production.

Password reset is a two-step, token-based flow. `POST /auth/reset-password`
stores a random single-use token with a one-hour expiry, and
`POST /auth/reset-password/confirm` validates it, replaces the bcrypt hash and
clears the token in one update. No email provider is wired in: for local demos,
`AUTH_RESET_TOKEN_IN_RESPONSE=true` returns the token in the request response so
the SPA can open `/reset-password` directly. The flag is off by default, and
production should replace it with a real mailer.

Signed-in users can also change their password from the profile page through
`PUT /auth/password`. It requires the current password (so a stolen token alone
cannot take over the account) and clears any pending reset token.

## Request lifecycle (example: place an order)

1. The SPA calls `POST /api/v1/orders` through Nginx.
2. Nginx routes `/api/v1/orders*` to `order-service:8005`.
3. `RequireAuth` validates the JWT and injects the user id.
4. `order-service` reads the user's `cart_items`, joins `products` and `sizes`,
   validates stock, builds `order_items`, and persists an `orders` row with
   status `pending`.
5. The SPA calls `POST /api/v1/orders/:id/pay`. `order-service` simulates the
   payment, records a `payment_transactions` row, marks the order `paid` /
   `processing`, atomically reserves stock for every size, and clears the cart.
   If a variant sold out since checkout, the stock updates roll back and the
   order stays payable.
6. `GET /api/v1/orders/my-orders` returns the user's order history.

## Frontend

The SPA is SolidJS + TypeScript, bundled by Vite. Routing is handled by
`@solidjs/router`; the routes are declared centrally in `frontend/src/index.tsx`.

- `frontend/src/context/AuthContext.tsx` owns the logged‑in user and token.
- `frontend/src/context/CartContext.tsx` owns cart state and reacts to auth changes.
- `frontend/src/context/WishlistContext.tsx` owns saved products, keeps the
  navbar badge in sync and surfaces toggle failures as a toast.
- `frontend/src/services/*` is the single place where HTTP calls live; UI
  components never call `fetch` directly.
- `frontend/src/config/api.ts` resolves each service URL: explicit
  `VITE_*_SERVICE_URL` override → `localhost:800x` in dev → same origin in
  production (so Nginx can proxy).

## Error handling conventions

- Handlers return JSON shaped as `{ "error": "message" }` on failure via
  `common.SendErrorResponse`, and success payloads as small `fiber.Map`s.
- Request bodies are parsed and validated with `common.ParseAndValidate`, which
  reads `validate:"..."` struct tags and returns human‑readable messages.
- The admin service installs a custom Fiber `ErrorHandler` so unexpected errors
  still return the standard error envelope.

## Observability and lifecycle

Every service installs `common.RequestID` and `common.RequestLogger`. The
middleware reuses an inbound `X-Request-ID` (or generates one), echoes it on the
response, and writes it into each access-log line, so a client report can be
matched to a log entry. On `SIGINT`/`SIGTERM` the services call Fiber's graceful
shutdown and allow in-flight requests up to ten seconds to finish, which keeps
Docker redeploys from cutting active checkouts off mid-request.

## Testing strategy

- **Unit tests** cover pure logic (token generation, validation formatting,
  password hashing, stock calculation, slug/number generation).
- **Handler tests** boot an in‑memory pure‑Go SQLite database, assign it to the
  service's `database.DB` global, and drive handlers through `app.Test(...)`.
  This exercises routing, middleware, validation and SQL without any external
  services.
- **Frontend tests** (Vitest) cover pure client logic and services with a
  mocked `fetch`.

See the `Makefile` for the exact commands.

## Roadmap

Ideas that are intentionally left out of the current scope:

- Move the duplicated `orders`/`order_items` models into `common` to remove drift risk.
- Make cancellation/refund idempotent so concurrent cancel requests cannot
  restore stock twice.
- Replace simulated payments with a real provider behind the existing
  `paymentService` seam.
- Add structured logging and request IDs across services.
- Consider per‑service databases with an API (rather than direct table joins) if
  the domain boundaries harden.

