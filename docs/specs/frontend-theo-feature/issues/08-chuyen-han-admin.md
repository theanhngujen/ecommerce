# 08: Cut `/admin` over to the SPA and remove the admin from Nuxt

**What to build:**
- `/admin/**` is served by the SPA locally, in Docker and on the demo. Nuxt has no admin code left.

**Blocked by:** 03, 04, 05, 06, 07

**Status:** resolved

- [x] Docker: `admin/Dockerfile` (static build, served by `caddy file_server`, SPA fallback to `index.html`). `docker-compose.yml` adds an `admin` service; the `Caddyfile` adds `handle /admin*`.
- [x] `/admin` without a trailing `/` must open the SPA on both Caddy and Netlify (ticket 02: Vite serves only `/admin/`; the router drops the trailing `/`).
- [x] Netlify: the build command also builds the admin and copies `admin/dist` into `web/dist/admin`; redirect `/admin/*` → `/admin/index.html` 200 (after `/api/*`); `[[headers]]` for `/admin/*` (no-store, noindex), with long caching only for `/admin/assets/*`.
- [x] Delete `web/app/pages/admin`, `components/admin`, `layouts/admin.vue`, `middleware/admin-auth.ts`, `assets/admin.css`, `utils/adminMenu.ts`, `useAdminSession`, `page-meta.d.ts` (if only the admin uses it), `routeRules['/admin/**']`.
- [x] CI: the unit test job also runs admin tests; the smoke/E2E job also builds the admin.
- [x] Update `docs/deploy.md` (the new build step), `docs/agents/local-walkthrough.md`, the README, and the "Web" section of `CODING_STANDARDS.md` for the admin.
- [x] `pnpm smoke` and `pnpm e2e` pass without changing tests (except smoke's `/admin/login` check, see below).

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-28):**
- Docker:
  - `admin/Dockerfile` builds with Node and copies `dist` into `/srv/admin` of a `caddy:2-alpine` image, so URL paths match file paths.
  - `admin/Caddyfile`: `try_files {path} /admin/index.html` (paths that are not files return the SPA page; `/admin` without a trailing `/` also returns it). The `X-Robots-Tag: noindex, nofollow` header on every path, `Cache-Control: no-store` for the page, long caching for `/admin/assets/*`.
  - The main Caddy adds `handle /admin*` → `admin:80`, before the default `handle`.
  - CI needed no changes: smoke and E2E build the stack with `docker compose`, so the `admin` service comes along.
- Netlify:
  - Build command: `pnpm --filter @ecommerce/web... --filter @ecommerce/admin... build && mkdir -p web/dist/admin && cp -R admin/dist/. web/dist/admin/`.
  - All three redirects use `force = true`, like the `/api/*` one already running on the demo, so Nuxt's SSR function never answers `/admin`:
    - `/admin/assets/*` points to itself (static files);
    - `/admin` → `/admin/index.html`;
    - `/admin/*` → `/admin/index.html`.

    The first matching rule wins, so order matters.
  - Headers: only one `/admin/*` rule (no-store, noindex). Netlify may merge the values of overlapping rules, so caching for `/admin/assets/*` is not split out as planned. On the demo, asset files are `no-store` too, but only need reloading when the page is reopened; in Docker, Caddy still caches them.
  - Not yet checked on real Netlify; review after the first deploy.
- Removed from Nuxt:
  - every admin page and component, the layout, middleware, `admin.css`, `page-meta.d.ts`, `routeRules['/admin/**']`;
  - `useAdminSession`, `useReportPeriod`;
  - admin-only utils: `adminMenu`, `auditLabels`, `contentPageKind`, `preorderLabels`, `productDraft`, `stockLabels`, `voucherLabels`.

  Checked before deleting: no web file still uses them.
- `chat.ts` still has `/admin` in the list of paths that hide the chatbot widget. The line is harmless and now has no effect; kept because `chat.test.ts` checks it.
- **One test had to change:** `scripts/smoke.ts` checked that `/admin/login` contains `<div id="__nuxt">`, exactly the setup this ticket replaces. The new check: `/admin/login` contains `<div id="app">` and `/admin/assets/`, keeping both the no-store and noindex headers. Added: `/admin` and `/admin/orders/100000` (a deep path) must return the SPA page. No other test changed.
- Documents:
  - README: added `admin/` and `web-kit/`, and how to run the admin in dev.
  - `docs/deploy.md`: the admin build and redirect section.
  - `local-walkthrough.md`: the `admin` service and how to rebuild it.
  - The "Web" section of `CODING_STANDARDS.md`: the admin feature rules, `web-kit`, the location of `ADMIN_PAGE_PERMISSIONS`.
- Checked locally (Docker Desktop):
  - `pnpm smoke --keep` passes 35/35, including the three new admin checks.
  - `pnpm e2e` passes 14/14. These specs use the admin: dashboard, pre-orders, refunds, reports, support, vouchers.
  - Signed in as owner on that stack and opened 43 admin pages (35 list and report pages, 8 detail pages from real data): no JS errors, no 5xx, no page showing an error notice. This step also covers the "not yet tried against the real API" parts of tickets 02–07.
  - Typecheck, lint, tests (web 18, web-kit 3, admin 11), `nuxt build`, `vite build` all green.
- On this machine smoke must run with `BUILDX_BAKE_ENTITLEMENTS_FS=0 SMOKE_POSTGRES_PORT=56432`, because Docker Compose needs the entitlements flag and Windows reserves port 55432.
