# 01: End-to-end walking skeleton

**What to build:** The thinnest slice running through every layer, so every later ticket only adds to it. A developer runs one Docker Compose command and gets Postgres, the Express API, the Nuxt website and Caddy on one domain. Opening the browser shows a Nuxt page displaying a status fetched from the API. Running the test command runs the HTTP test suite (supertest + real Postgres through Testcontainers) green.

This is a prefactor ticket: it builds the shared pieces so later tickets don't have to build them again:
- a uniform API error structure (error codes, per-field validation errors);
- pino logs with a request id;
- a `shared` package with Zod schemas shared by the API and Nuxt;
- a way to inject adapters (storage, mailer) through app configuration so tests can swap in fakes.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] A pnpm monorepo with 3 parts api, web, shared; lint and typecheck run from the repo root
- [x] Local Docker Compose builds Postgres (with `unaccent` and `pg_trgm` enabled), the API, Nuxt and Caddy; Nuxt and the API run on the same domain (`/api/*` goes to Express)
- [x] Prisma has a first migration enabling those two extensions
- [x] `/healthz` returns 200 when the DB is reachable and an error when the DB connection is lost
- [x] A Nuxt page (SSR) calls the API and shows the result
- [x] A request with the wrong schema returns the uniform error structure, with per-field errors
- [x] Each request has a request id appearing in the JSON log and in a response header
- [x] The test suite runs the app in-process on real Postgres through Testcontainers, each test with a clean DB; at least one test for `/healthz` and one for a validation error
- [x] The code has an injection point for adapters through app configuration, ready for fake storage and mailer

## Comments

**2026-10-21:** Completed in commit `296a169`. Checked by actually running:
- `pnpm lint`, `pnpm typecheck`, `pnpm test` at the repo root are all green (10 tests, Postgres 17 through Testcontainers, each test a DB cloned from a template).
- `docker compose up --build`: the migration enables `unaccent` and `pg_trgm`; through Caddy at `http://localhost`, `/healthz` returns 200, the Nuxt home page (SSR) shows the status fetched from the API; stopping Postgres makes `/healthz` return 503 `SERVICE_UNAVAILABLE`.
- The validation error test uses a test endpoint attached through `createApp(deps, extraRoutes)`; once real endpoints take input (ticket 02/05), move the test there and drop this parameter.
