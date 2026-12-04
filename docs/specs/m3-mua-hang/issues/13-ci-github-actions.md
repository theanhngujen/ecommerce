# 13: CI on GitHub Actions

**What to build:**
- Every push and every PR to GitHub runs lint, typecheck, API tests and smoke on a Linux runner automatically.
- The CI part is split from M0–M1 ticket 15. Building images, deploying and the VPS stay in that ticket, waiting for a domain and a VPS.

**Blocked by:** —

**Status:** resolved

- [x] `.github/workflows/ci.yml` runs on push and pull_request; uses pnpm with a cache, Node at the version the repo declares (`engines` or `.nvmrc`)
- [x] Jobs: lint, typecheck, API tests, `pnpm smoke`. Testcontainers works on the ubuntu runner since it already has Docker
- [x] No retries to hide failures. Per the note in M0–M1 ticket 15, Linux CI is the reference for judging flaky tests on Docker Desktop
- [x] No secrets needed: the workflow uses test values, the payment gateway is the simulated one
- [x] Record in M0–M1 ticket 15 that the CI part moved to this ticket
- [ ] Check the workflow is valid (with `actionlint` if it runs). Running it for real on GitHub needs the branch pushed: tell the user so they push and look at the result

**Note:** `knip` (noted in the retro) is for later, not part of this ticket.

**Implementation decisions (2026-11-02):**
- Workflow `.github/workflows/ci.yml`, named `CI`, runs on `push` (every branch) and `pull_request`. Four parallel jobs on `ubuntu-latest`: `lint` (`pnpm lint`), `typecheck` (`pnpm typecheck`), `test-api` (`pnpm --filter @ecommerce/api test`, Testcontainers using the runner's Docker), `smoke` (`pnpm smoke`). `permissions: contents: read`; `concurrency` cancels older runs for the same ref and event type.
- The Node version is declared in a newly added `.nvmrc` (`24`, matching `node:24-slim` in the Dockerfile); setup-node reads `node-version-file: .nvmrc`. pnpm comes from `packageManager` through `pnpm/action-setup@v4`; the pnpm store is cached through `actions/setup-node` (`cache: pnpm`).
- The `smoke` job runs no `pnpm install` and no cache: `scripts/smoke.ts` only uses Node's built-in modules, the api/web images build inside `docker compose`. Smoke generates its own `JWT_SECRET`, emails in log mode, files in memory, so no secrets are needed. Any ticket adding a required api environment variable (e.g. the payment gateway) must default to the simulated gateway in `docker-compose.yml`, otherwise smoke on CI goes red.
- No retries at any step.
- Not checked with `actionlint`: running a downloaded binary is blocked on this machine and Docker Desktop is off. The workflow was read carefully, `prettier --check` passes. The last checkbox is unticked: the user needs to push the branch to see a real run on GitHub.
