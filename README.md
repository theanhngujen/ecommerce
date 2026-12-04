# Atelier: retail for imported luxury brands

A website selling imported shoes, clothing, watches, handbags and perfume, with an admin for staff. It covers in-stock sales and pre-orders with deposits, VNPAY payments (sandbox), vouchers, cancellations and refunds, returns, exchanges and warranty, reports, and an advisory chatbot running on free models.

Demo: https://shop.ateliere.workers.dev (web) and https://atelier-demo-api.onrender.com (API). Demo data is fictional; payments run in sandbox, with no real money.

## Layout

| Folder     | Contents                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------- |
| `api/`     | Express + Prisma API (Postgres), pg-boss background jobs. Tested with vitest + Testcontainers. |
| `web/`     | Nuxt + Tailwind customer site, one layer per feature in `web/layers/` (ADR 0019).           |
| `admin/`   | Vue 3 + Vite SPA for the admin, served at `/admin` on the same origin as the API (ADR 0019). |
| `web-kit/` | Code shared by web and admin: session, formatting, labels, Tailwind preset.                 |
| `shared/`  | Zod schemas and types shared by the API and the web.                                        |
| `e2e/`     | Playwright tests running on the `pnpm smoke --keep` stack.                                  |
| `scripts/` | Smoke check, demo data, chatbot check, deploy wizard.                                       |

## Requirements

- Node.js 24 (`.nvmrc`) and pnpm 10 (`corepack enable`).
- Docker (Docker Desktop on Windows and macOS): runs the local stack and the API tests.

## Running locally

```bash
pnpm install
cp .env.example .env
```

In `.env`:

- `JWT_SECRET`: a random string of at least 32 characters, for example `openssl rand -base64 48`.
- To see product images: enable local S3 following the `STORAGE_PROVIDER` notes in `.env.example` (`COMPOSE_PROFILES=local` and the `R2_*` variables). The demo data needs this step.
- Payments and chatbot: see the two sections below. Left empty, the payment simulator is used and the chatbot is off.

Build the stack (Postgres, migrations, API, web, admin, Caddy), then load the demo data:

```bash
docker compose up -d --build
node scripts/demo-seed.ts
```

Open http://localhost. The admin is at http://localhost/admin/login; `demo-seed` prints the owner account when it finishes. The owner creates warehouse, sales and accountant staff under **Nhân sự & Vai trò** (Staff & roles).

To work on the admin without rebuilding the image: `pnpm --filter @ecommerce/admin dev`, then open http://localhost:5173/admin. Vite forwards `/api` to the local stack through Caddy (http://localhost; change it with `ADMIN_API_PROXY`).

On Windows, if `docker compose up --build` reports `additional privileges requested`, run `BUILDX_BAKE_ENTITLEMENTS_FS=0 docker compose up -d --build`, or run the command from PowerShell.

Email is not really sent locally (`MAIL_PROVIDER=log`): the email content is in `docker compose logs api`. To send for real, set `MAIL_PROVIDER=brevo`, `BREVO_API_KEY` and `MAIL_FROM` in `.env` (ADR 0020).

## Payments

Without VNPAY keys the API uses the payment simulator: the `/thanh-toan-gia-lap` page has a "Giả lập đã thanh toán" (simulate paid) button.

To try the VNPAY sandbox, set `VNPAY_TMN_CODE` and `VNPAY_HASH_SECRET` in `.env`. How to get the keys and the test card (NCB bank) is in [docs/vnpay.md](docs/vnpay.md).

## Chatbot

Set `GROQ_API_KEY` (https://console.groq.com/keys) and optionally `OPENROUTER_API_KEY` in `.env`, then the owner turns the chatbot on under **Chatbot** in the admin. The model chain and the free-tier limits are in [ADR 0017](docs/adr/0017-chatbot-dung-model-mien-phi-qua-chuoi-du-phong.md).

Check quality and token counts after changing the prompt or the model: `pnpm chatbot-check --api http://localhost`.

## Checks

| Command                              | What it does                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| `pnpm lint`, `pnpm typecheck`        | ESLint and TypeScript for the whole workspace                                 |
| `pnpm test`                          | API tests (Docker must be running), web, web-kit and admin tests              |
| `pnpm smoke`                         | Builds a separate stack on port 8081, seeds through the API, reads real HTML; removes the stack when done |
| `pnpm smoke --keep` then `pnpm e2e`  | Browser tests on the smoke stack; on a machine with Edge set `E2E_CHANNEL=msedge` |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, API tests, smoke and E2E on every PR. On Docker Desktop, API tests occasionally fail on a Postgres connection timeout; rerun that file alone. CI on Linux is the reference.

## Demo deployment

Web on Cloudflare Workers, API on Render, Postgres on Neon, images on Cloudflare R2. Configuration, deployment and logs are in [docs/deploy.md](docs/deploy.md), [ADR 0011](docs/adr/0011-trien-khai-demo-netlify-render-neon.md) and [ADR 0021](docs/adr/0021-web-demo-tren-cloudflare-workers.md). Deploy the web with `pnpm deploy:web`.

Limits of the demo on free plans:

- Render does not always deploy automatically after a merge; when it does not, click **Manual Deploy** in the Render dashboard. The service sleeps after 15 minutes without requests, and the first call takes about a minute.
- Workers Free allows 10 ms of CPU per request and SSR uses more; Cloudflare currently still lets it run. If customers see error 1102, move to Workers Paid.
- Automatic refunds through VNPAY cannot reach the sandbox API from Render (Singapore). The refund stays in "cổng đang xử lý" (gateway processing); the accountant marks it failed and refunds by bank transfer.

## Documents

- [docs/project-overview.md](docs/project-overview.md): product and business direction.
- [GLOSSARY.md](GLOSSARY.md): terms used in code and documents.
- [docs/adr/](docs/adr/): architecture decisions.
- [CODING_STANDARDS.md](CODING_STANDARDS.md): coding conventions.
- `docs/specs/<milestone>/`: the spec and tickets of each milestone, M0 to M8.
