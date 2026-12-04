# Coding standards

Reviewers read this file when running `/code-review`. It records judgement calls only; whatever lint, Prettier, typecheck and tests already catch is not repeated here. Terms follow `GLOSSARY.md`; architecture decisions follow `docs/adr/`.

## Public data

- **Published snapshot:** customer endpoints read only from the published version (for example `content_page_version`), never from any field of the draft, not even secondary fields such as type or slug. A customer-visible field that can be edited in the draft is either copied into the snapshot or fixed at creation. This applies to content pages and to products (ticket 11). The exception is the availability of the variants in the snapshot, never with a quantity or allocation count: in stock or not is read directly from on hand minus reserved (`on_hand - reserved > 0`, ADR 0006, ADR 0007); available for pre-order or not, with the deposit rate and delivery window, is read directly from the open pre-order campaign (M4, `preorderOffers`). A campaign is operational state like stock, not published content.
- Whatever must be kept as evidence (audit log, published versions) is append-only, blocked by a trigger in the migration, not merely by the API lacking an update endpoint.

## Writes in the admin API

- Every write goes through `audited()` (ADR 0003). `before`/`after` hold the object's business fields, never passwords, hashes or tokens.
- An operation that changes nothing writes nothing: no audit record, no side effects (session revocation, new version), and it returns the current state with 200.
- Invariants spanning several rows (at least one owner remains, version numbers increase) are held by a lock inside that same transaction (`FOR UPDATE` or `pg_advisory_xact_lock`), not by checking first and writing afterwards.
- Routers declare permissions with `requirePermission` (ADR 0002). A new permission, or an existing permission used for a new feature, is recorded in the ticket's decisions.

## API contract

- Input goes through `parse(Schema, …)` with the schema from `@ecommerce/shared`; the response body is typed with that schema (`const body: X = …; res.json(body)`).
- Intentional errors throw `AppError` with an `ErrorCode`; per-field errors carry `fields`.

## Modules

The backend is split into layered modules (ADR 0018, spec `docs/specs/kien-truc-module-nhieu-lop/`). `api/src` holds `app.ts` (mounts every module's routes), `server.ts`, `jobs/` (pg-boss workers and expired-data cleanup), `core/` (shared base layer), `modules/`, `cli/`, `generated/`.

- **Layout:** `modules/<name>/` has `<name>.module.ts` (wires repository → service → controller → route), `.route.ts` (path, `access`, permissions), `.controller.ts` (reads input, calls the service, returns the body), `.service.ts` (business logic, opens the transaction, writes audit), `.repository.ts` (queries, always takes `db`), `.mapper.ts`, `.interface.ts`, `dto/index.ts` (re-exports zod schemas from `@ecommerce/shared`), `index.ts`. A missing layer gets no empty file; a module that absorbs existing business files names them `<name>-<task>.ts` or `<name>.<task>.ts`.
- **New module:** `pnpm --filter @ecommerce/api gen:module` generates the skeleton; then add the module to `createModules` (`modules/index.ts`) in dependency order. That order is also the route mounting order: routers with a shared guard (`/stock`, `/reports`, `/products`) mount after child routes with their own permission, and the `customer` route at `/account` mounts after the other `/account/…` routes.
- **The service opens the transaction.** Repositories never open one. Calls into another module inside a transaction pass `tx`; the `db`/`tx` parameter is mandatory.
- **Audit inside the transaction** through `audited(prisma, ctx, fn)`, where `ctx` is a `RequestContext` (`contextOf(req)`). Services do not take `req`; if they need the IP or a logger they take it separately.
- **State transitions lock:** `lockById` (`FOR UPDATE`) or `updateMany` with a condition on the source state, then check. Single-row settings (shipping fee, return window, legal info, chatbot settings) lock with `pg_advisory_xact_lock`.
- **Module boundaries:** a module imports another module only through its `index.ts`; `core/` never imports `modules/`. ESLint blocks both. A module receives another module through its constructor (`query`, `service`, `ledger`) or through a port type in `.interface.ts`. Stateless functions and objects that work only inside the `db` they are given (`stockLedger`, `preorderApi`, `cartVariants`, the payment and refund write functions) may be exported from `index.ts` so business files of other modules can call them inside their own transaction.
- **Export order in `index.ts`:** leaf files first, the `.module.ts` file last. When two modules import each other (orders with pre-orders, support, payments), this order avoids using a constant before initialisation while ESM loads.
- **Controllers** do not `try/catch` (Express 5 forwards async errors); parse input in the same order as the old route, because that order decides which error is returned first.

## Tests

- Tests go through HTTP (supertest on a real Postgres). `prisma` in tests is only for setting up initial state, not for checking results.
- Exceptions when no HTTP path reaches the behaviour: triggers that block updates (tried with raw SQL), background jobs (call the job function directly), invariants the current API does not reach (for example the negative-stock guard under concurrent decrements). Results are still checked through HTTP when possible, and a comment in the test says why the shortcut is needed.
- Test names describe the behaviour in Vietnamese and read like a line of specification.
- E2E (`e2e/`, Playwright on the `pnpm smoke --keep` stack): act through the UI like a user, select elements by role or label, and use `data-testid` only when there is no other way. Setup data and checked results (stock, ledger, order state) go through the admin API, never the DB. The single exception: `e2e/support/rate-limit.ts` clears the smoke stack's rate-limit counter table, because every E2E request comes from one IP and no API resets the counters; add no other DB write path.

## Web

- The customer site (`web/`, Nuxt) is organised by feature with Nuxt Layers (ADR 0019): each feature is `web/layers/<feature>/`, with an empty `nuxt.config.ts` and an `app/` holding `pages/`, `components/`, `composables/`, `utils/`. `web/app/` keeps only the shell: `app.vue`, `error.vue`, `layouts/`, `assets/`.
  - Pages and components do not call `$fetch`, `useAsyncData`, `accountFetch` or `optionalAuthFetch`. Calls and parsing with shared schemas live in `utils/<feature>Api.ts`: pure functions that take a fetch function, testable without Nuxt. Pages call the layer's composables (`use<Feature>Api()`, `useProduct(slug)`…).
  - SSR-rendered data: a composable wraps `useAsyncData` with `apiBase` and keeps a stable key. Browser-only calls (placing an order, cancelling, chatbot) use the public fetch or the fetch from `useCustomerSession()`.
  - Nuxt auto-imports every layer into one namespace, so export names must be unique. A layer uses only components and composables of other layers, never functions in another layer's `utils/`. Imports inside a layer use relative paths, not `~/` (which points at `web/app`).
- The admin is a separate SPA in `admin/` (Vue 3 + Vite, ADR 0019), organised by feature: `admin/src/features/<feature>/` has `routes.ts`, `api.ts`, `pages/`, `components/`, `index.ts`.
  - Pages and components do not call the API: every `/api/admin/...` call and its parsing with shared schemas lives in the feature's `api.ts`, through `adminFetch`.
  - A feature uses only what another feature exports from its `index.ts`, imported through `@/features/<name>/index.ts`; ESLint blocks imports of another feature's internal files.
  - A page's permission is declared in `meta.permission` in `routes.ts`; the guard in `admin/src/app/guard.ts` checks it.
  - Imports are explicit (no Nuxt-style auto-import); `RouterLink` replaces `NuxtLink`.
- Code used by both web and admin (session, API error messages, formatting, labels, Tailwind preset, the Support\* components) lives in `web-kit/`. The web auto-imports it through `imports.dirs` and `components.dirs` in `web/nuxt.config.ts`; the admin imports from `@ecommerce/web-kit`.
- An admin page that shows a link, button or figure belonging to another page filters it by that page's permission, taken from `ADMIN_PAGE_PERMISSIONS` (`admin/src/shared/menu.ts`: menu items and sub-pages) through `canOpen`, without redeclaring the permission locally.
- A change to the HTML customers receive (layout, footer, a new page) adds or updates the matching check in `scripts/smoke.ts`.

## Commits

- Commit subjects are English Conventional Commits: `<type>(<scope>): <subject>`, at most 100 characters. `type` is one of `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`, `style`, `revert`. `scope` is optional; it is a code area such as `api`, `web`, `orders`, `payments`. Example: `feat(orders): cancel paid pre-orders`.
- Vietnamese is allowed only inside double quotes, when it is a UI label, for example `feat(catalog): customers see "Đặt trước"`.
- PR titles follow the same form, because the merge commit uses the PR title as its body.
- The `commit-msg` hook (`scripts/check-commit-msg.ts`) rejects malformed subjects. Commits git creates itself (merge, revert, fixup) are skipped.

## Documents

- Every document in the repo (README, GLOSSARY, `docs/`: overview, ADRs, specs, tickets) is written in English, using the English term names from `GLOSSARY.md`. Text customers see (UI labels, email copy) and Vietnamese URL paths are quoted as they appear in the app. File and folder names stay as they are, since code and other documents link to them.

## Comments

- Comments are English and short, giving a reason or a constraint the code cannot show, usually one line. Density follows neighbouring files. Business terms use the English names in GLOSSARY; older comments that quote a Vietnamese GLOSSARY term (for example GLOSSARY "Phần còn lại") are still resolvable through each entry's Vietnamese name. Customer-facing text and sample data quoted in comments stay as they are. The whole repo moved to English comments (2026-11-24); old SQL migrations stay unchanged because Prisma checks their checksums.
