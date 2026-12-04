# 15: CI/CD and staging/production environments

**What to build:**
- Every push to GitHub runs lint, typecheck and tests in CI automatically.
- The main branch is built into images, pushed to GHCR and deployed to staging automatically. Production is deployed when the operator triggers it deliberately.
- Staging and production share one VPS but have separate DBs, buckets and secrets. Prisma migrations run as a separate step before the app starts.

This ticket needs a human: create the GitHub repo, have a VPS, have Cloudflare and Sentry accounts. The operator first runs the wizard `bash scripts/setup-infra.sh` to create the repo, environments, secrets and variables. The agent writes the workflow and server configuration **using exactly the names listed at the top of that script**.

**Blocked by:** 01 (End-to-end walking skeleton)

**Status:** wontfix

**Closed (2026-11-23):** the user settled the scope: no VPS, staging or separate production needed; CI already exists in M3 ticket 13. The product runs on the Netlify + Render + Neon demo (ADR 0011, `docs/deploy.md`).

- [ ] The operator has finished the wizard: a GitHub repo exists, with 2 environments `staging` and `production`, and the wizard's summary has no manual items left
- [ ] A CI workflow runs lint, typecheck and tests (Testcontainers) on every push and PR. Linux runner; CI is the test gate, no retries enabled to hide failures (see the note below)
- [ ] The main branch builds images for api and web, pushes them to GHCR, then deploys staging over SSH + `docker compose pull`. Production deploys are triggered by hand and use the `production` environment
- [ ] On deploy, the `.env` file on the VPS is built from the matching environment's secrets and variables; no secrets stored in the repo
- [ ] Prisma migrations run as a separate step before the app starts; a failed migration stops the deploy
- [ ] Caddy serves both domains over HTTPS. Staging and production use separate DBs and buckets
- [ ] After deploy, `/healthz` of both environments returns 200
- [ ] A short document on how to deploy and how to roll back (rerun with the previous image tag)

**Note (2026-10-28):** On Windows + Docker Desktop, API tests occasionally fail with `Connection terminated due to connection timeout` (about 1 in 14 full runs; a rerun passes). Diagnosed: Docker Desktop's port forwarding layer sometimes freezes for 10–40 seconds, and new connections from the host cannot reach the Postgres container, while Postgres and the Node workers stay healthy. The app code has no bug. Decision: no fix on the local machine, rely on Linux CI (which lacks this port forwarding layer). If Linux CI fails the same way, it is a different bug that needs diagnosing again. Details: `docs/specs/m0-m1-nen-mong-danh-muc/implement-spec/progress.md`, section "Diagnosing flaky tests".

**Note from the retro after the whole-branch review (2026-10-30):** this ticket's CI should also run:
- `pnpm smoke`: it already checks for unfounded origin claims on customer pages (ADR 0005), which only helps when CI runs it.
- A browser admin smoke (Playwright) on the `pnpm smoke --keep` stack: sign in as owner, edit and save a variant, publish; sign in as `warehouse` and check the dashboard shows no catalogue shortcut. Smoke currently only reads the admin SPA's frame.
- `knip` to report unused files and libraries (needs configuring for Nuxt's auto-imports).

**Note (2026-11-02):** The CI part (lint, typecheck, API tests with Testcontainers and `pnpm smoke` on every push and PR, no retries) moved to M3 ticket 13 (`docs/specs/m3-mua-hang/issues/13-ci-github-actions.md`), workflow at `.github/workflows/ci.yml`. The CI checkbox above is handled by that ticket. What remains here: building images, pushing to GHCR, deploying staging/production to the VPS, Caddy with two domains, deploy and rollback documents. The Playwright admin smoke belongs to M3 ticket 14; `knip` is still for later.

## Comments

- 2026-11-25: deleted `scripts/setup-infra.sh` (the VPS infrastructure wizard) since this ticket is wontfix. Recover it from git history if moving to a VPS later.
