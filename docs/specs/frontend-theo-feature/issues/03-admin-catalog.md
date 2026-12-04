# 03: Admin feature `catalog`

**What to build:**
- Move the catalog pages into `admin/src/features/catalog/`.

**Blocked by:** 02

**Status:** resolved

- [x] Pages: `products/index`, `products/[id]`, `brands`, `categories`, `attribute-schemas`, `commitment-types`, `bulk-images`, `import`.
- [x] Components: AttributeInput, ProductCommitments, ProductDocuments, ProductImages, ProductStatusBadge, PublicationPanel, SizeChartEditor, VariantMatrix. Utils: productDraft (and productType if the admin uses it).
- [x] Every `/api/admin/...` call of these pages lives in `features/catalog/api.ts`, parsed with shared schemas; pages do not call `adminFetch`.
- [x] Markup and classes unchanged. `NuxtLink` → `RouterLink`, `definePageMeta` → `meta` in `routes.ts`.
- [ ] Open each page in dev: list, edit, image upload, import. Ran against a mock API; not yet against the real API, see below.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-28):**
- The repetitive part was done by script (`NuxtLink` → `RouterLink`, `<AdminX>` → `<X>` with an import, dropping `definePageMeta`, adding explicit imports for Vue, vue-router, web-kit, the session and files in the feature). Extracting the API was done by hand, call by call. Markup, classes and `data-testid` unchanged.
- Page file names: `<Name>Page.vue` (`ProductsPage`, `ProductDetailPage`, `BrandsPage`, …). `routes.ts` keeps exactly the old permissions (`['catalog.edit', 'price.edit']` for products, `commitment.edit`, `media.upload`, otherwise `catalog.edit`).
- `api.ts`: one function per call, responses parsed with shared schemas, FormData bodies built inside the api. Bodies that match a shared request schema are typed with `z.input<…>` (brands, categories, commitment types, commitments, images, attribute schemas). The product and variant editor drafts hold `null` values or extra fields, so they are loosely typed (`Record<string, unknown>`); the API still validates and returns per-field errors as before. The admin adds a `zod` dependency (types only).
- `PRODUCT_TYPE_LABELS` (`productType.ts`) is also used by customer pages (menu, search, product page), so it moved into `web-kit/src/labels/`. The web still auto-imports it as before. `productDraft.ts` is admin-only: copied into `features/catalog/` (also merging ticket 02's `PRODUCT_STATUS_LABELS`); the web copy is deleted in ticket 08.
- `App.vue` adds two things to behave like `NuxtPage`:
  - Pages are wrapped in `<Suspense>`, because they `await` directly in `<script setup>`. With `key = route.path`, a page is rebuilt when only a param changes (`/admin/products/1` → `/2`).
  - `onErrorCaptured`: an error while loading a page (product not found, API connection lost) shows "Không tải được trang: …" (could not load the page) inside the layout, cleared on navigation. Nuxt used to show an error page; without this catch the SPA would leave the whole page blank.
- The `@` alias changed to `'/src'` (a root-relative path) in `vite.config.ts` and `vitest.config.ts`. An absolute path produced a lowercase drive letter `d:`, different from the root's `D:`, so Vite served files through `/@fs/...`. The same module could then load twice, for example two copies of the session. Rechecked: files are served through `/src/...`.
- Checked locally: typecheck, lint, tests (web 18, web-kit 3, admin 8) green; `vite build` and `nuxt build` pass. Docker Desktop was still off, so pages were opened in Chromium (Playwright) against a mock API:
  - 7 list pages (products, brands, categories, attribute schemas, commitment types, bulk images, import) show the right titles, with no JS errors.
  - The product edit page passed 15/15 steps: every block present (details, variants, images, documents, commitments, publishing, policies); saving the product, saving a variant and publishing all send the right request and body, with a notice and an updated badge.
  - Ticket 02's sign-in flow still 18/18.
  - Real file uploads and the real API are not tried yet.
