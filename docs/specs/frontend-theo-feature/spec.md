# Spec: A feature-based frontend, with the admin as a separate SPA

**Status:** resolved

The decision is recorded in ADR 0019, chosen by the project owner on 2026-11-28. This is a large refactor: no URL changes, no HTTP contract changes, no API changes, no migration.

## Problem Statement

`web/app` groups code by file type:
- `components/` has 19 customer components mixed with shared ones; `components/admin/` has 18 admin components.
- `utils/` has 23 files and `composables/` has 7 files belonging to every domain, from the cart and order labels to the admin menu.
- 57 of 67 pages call the API themselves (`useAsyncData`, `adminFetch`) and parse responses right in the page.
- The admin (about 12,700 lines, 39 pages) and the customer pages (about 5,800 lines) share one Nuxt app. The admin runs only in the browser (`ssr: false`).

Changing one feature means digging through three or four folders. The backend has a module pattern (ADR 0018); the frontend has none.

## Solution

### Folder structure

```
web-kit/                         # @ecommerce/web-kit: code shared by web and admin
├── src/
│   ├── session/tokenSession.ts  # createTokenSession (ofetch + vue ref, no Nuxt dependency)
│   ├── errors/apiErrorMessage.ts
│   ├── format/                  # dates, catalogFormat, renderMarkdown
│   ├── labels/                  # orderLabels, supportLabels, commitmentKind
│   ├── components/              # SupportAttachments, SupportImagePicker, SupportLinesPicker
│   └── index.ts
└── tailwind-preset.ts           # colours, fonts, container: shared by web and admin

web/                             # Nuxt: customer pages only
├── app/                         # shell: app.vue, error.vue, layouts/default.vue, assets
├── layers/
│   ├── shared/app/              # useSeo, seo, pageError: used only in web
│   └── <feature>/
│       ├── nuxt.config.ts       # defineNuxtConfig({}); the layer declares nothing else
│       └── app/
│           ├── pages/           # paths unchanged
│           ├── components/
│           ├── composables/     # use<Task>(): wraps useAsyncData + api calls, returns parsed data
│           └── utils/           # <feature>Api.ts: plain API functions; the feature's own labels and calculations
├── server/routes/               # robots.txt, sitemap.xml (unchanged)
└── nuxt.config.ts

admin/                           # @ecommerce/admin: Vue 3 + Vite + vue-router, base `/admin/`
├── index.html
├── vite.config.ts               # base '/admin/'; dev proxy /api → API
├── src/
│   ├── main.ts
│   ├── App.vue
│   ├── app/
│   │   ├── router.ts            # merges every feature's routes; paths keep the /admin prefix
│   │   ├── guard.ts             # replaces the admin-auth middleware
│   │   ├── AdminLayout.vue
│   │   ├── NotFoundPage.vue
│   │   └── home/                # the /admin overview page: HomePage.vue + homeApi.ts
│   ├── shared/                  # useAdminSession (adminFetch), permissions, menu.ts (ADMIN_PAGE_PERMISSIONS),
│   │                            # UI components shared within the admin
│   ├── assets/                  # main.css (web-kit tokens + Tailwind), admin.css
│   └── features/<feature>/
│       ├── routes.ts            # RouteRecordRaw[]; meta.permission replaces definePageMeta
│       ├── api.ts               # calls /api/admin/..., parses with shared schemas
│       ├── pages/               # <Name>Page.vue
│       ├── components/
│       ├── composables/
│       └── index.ts             # exports routes and what other features may use
└── test/
```

### Feature table

There are 12 features. A feature with no customer side or no admin side leaves that side empty.

| Feature | Web (layer) | Admin (feature) |
|---|---|---|
| `catalog` | `index`, `san-pham/[slug]`, `danh-muc/[slug]`, `thuong-hieu/*`, `tim-kiem`; CategoryMenu, ProductCardGrid, ProductSearch, EvidencedCommitments | `products/*`, `brands`, `categories`, `attribute-schemas`, `commitment-types`, `bulk-images`, `import`; AttributeInput, ProductCommitments, ProductDocuments, ProductImages, ProductStatusBadge, PublicationPanel, SizeChartEditor, VariantMatrix; productDraft |
| `checkout` | `gio-hang`, `dat-mua`; CheckoutContactFields; useCart, cart, useShippingForm | `shipping-fees` |
| `voucher` | VoucherField, VoucherConflictBox; useVoucherCode, voucherReasons | `vouchers/*`; VoucherForm |
| `order` | `don-hang/[code]`, `tai-khoan/don-hang/[code]`; OrderView, AccountOrders; orderToken | `orders/*`; FulfillmentPanel, ExceptionsPanel, CancelPaidForm |
| `payment` | `thanh-toan-gia-lap` | `reconciliation`; ReconciliationPanel, RefundPanel |
| `preorder` | `dat-truoc/[variantId]` | `preorders/*`; PreorderCampaignForm |
| `stock` | none | `stock/*` |
| `support` | `yeu-cau/[code]`, `tai-khoan/yeu-cau/[code]`; SupportRequests, SupportThread; supportClient | `support/*`, `return-windows`; SupportReturnPanel, SupportWarrantyPanel |
| `account` | `dang-ky`, `dang-nhap`, `quen-mat-khau`, `dat-lai-mat-khau`, `xac-minh-email`, `tai-khoan/index`; useCustomerSession | `login`, `staff`, `audit` |
| `content` | `trang/[slug]` | `pages/*`, `legal-info` |
| `report` | none | `reports/*` (including `reports.vue`); ReportExportButton, useReportPeriod |
| `chatbot` | ChatWidget; chat | `chatbot/*` |

In `web-kit`: tokenSession, apiErrorMessage, dates, catalogFormat, renderMarkdown, orderLabels, supportLabels, commitmentKind, productType (PRODUCT_TYPE_LABELS, ticket 03), and the three Support* components both sides use. Files used only by the admin (preorderLabels, stockLabels, voucherLabels, auditLabels, contentPageKind) stay in `web/app/utils` until the matching admin feature moves (tickets 03–07), then go into that feature.

### Rules

1. **Pages do not call the API.** No `$fetch`, `useAsyncData`, `adminFetch` or `X.parse(...)` in page files. Pages call their feature's composables or `api` functions.
2. **Feature boundaries.** Admin: a feature imports only `features/<other>/index.ts`, never internal files; ESLint (`no-restricted-imports`) blocks this. Web: Nuxt auto-imports every layer into one namespace, so export names must be unique. A layer uses only another layer's components and composables, never functions in another layer's `utils/`.
3. **API calls in the customer web:** SSR calls go through `useAsyncData` with `apiBase` (keeping the current CODING_STANDARDS rule). Functions in `<feature>Api.ts` take a base URL or a fetch function, so they are testable without Nuxt.
4. **Admin permissions:** routes declare `meta: { permission }`, and the guard in `router.ts` checks it (keeping the old middleware's behaviour: when not signed in, try refresh before going to `/admin/login`; when lacking permission, go to `/admin`). Links, buttons and figures leading to other pages are still filtered by `canOpen` based on `ADMIN_PAGE_PERMISSIONS`.
5. **No change to the HTML customers receive and no change to the admin's look.** Moved code keeps its markup and Tailwind classes.
6. **Comments in short English** (repo convention).

### Deployment and local runs

- **Netlify (ADR 0011):** the build command builds both `@ecommerce/web` and `@ecommerce/admin`, then copies `admin/dist` into `web/dist/admin`. The redirect `/admin/*` → `/admin/index.html` (200) goes after the `/api/*` redirect. The `cache-control: no-store` and `x-robots-tag: noindex, nofollow` headers for `/admin/*` move from `routeRules` to `[[headers]]`; only `/admin/assets/*` (hashed files) may be cached.
- **Docker/Caddy:** add an `admin` service (static build, served by `caddy file_server`). The `Caddyfile` adds `handle /admin*` → `admin:80`, before the default `handle`.
- **Dev:** `pnpm --filter @ecommerce/admin dev` runs Vite with an `/api` proxy to the local API, so cookies stay same-origin.
- **CI:** `pnpm typecheck`, `pnpm lint` and `pnpm test` (all run with `-r`) include the admin and web-kit automatically. The unit test job adds `pnpm --filter @ecommerce/admin test`. The E2E build step also builds the admin.

## Implementation Decisions

- The admin is built in full on the branch while the web still serves the old `/admin`. Only the cutover ticket (08) changes routing and removes the admin from Nuxt, so every commit on the branch still runs.
- The admin uses the same Vue version, Tailwind 3 and `lucide-vue-next` as the web. No state library (Pinia): the session stays a module-level variable as now.
- `useAdminSession` no longer calls `navigateTo` but takes a `router`. A 401 still leads to `/admin/login`.
- The admin's `<title>` is set in `router.afterEach` from `meta.title`, where the current page sets a title.

## Testing Decisions

- The safety net is E2E (8 Playwright specs) and `scripts/smoke.ts`. URLs do not change, so tests are not changed; when a ticket turns a test red, fix the code, not the test.
- The web's Vitest tests (`cart`, `chat`, `seo`) move with their source files: only import paths change.
- Add unit tests for the admin guard (not signed in, refresh succeeds, missing permission) and for `canOpen`.
- Each ticket runs typecheck, lint, unit tests; open the moved pages in a browser. Full E2E runs in ticket 08 and in CI.

## Out of Scope

- Changing the look, the UX, or adding features.
- Changing the API, cookies, CORS.
- A global store (Pinia), a data fetching library (TanStack Query).
- A feature generator (can be done later if needed).
- Turning the customer web into an SPA.

## Further Notes

- Ticket order: 01 web-kit → 02 admin shell → 03–07 move the admin features (in parallel) → 08 cutover → 09 layer shell + catalog → 10, 11 the remaining layers and cleanup.
- Afterwards: update the "Web" section of `CODING_STANDARDS.md` (drop the `components/admin/` rule, add the layer/feature rules), `docs/deploy.md`, the README.
