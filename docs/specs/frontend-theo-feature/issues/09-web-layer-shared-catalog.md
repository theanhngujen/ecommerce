# 09: Web: the `shared` layer and the template `catalog` layer

**What to build:**
- Settle the layer pattern for the customer web with the `catalog` layer, the most-read pages.

**Blocked by:** 08

**Status:** resolved

- [x] `web/layers/shared/`: useSeo, seo, pageError.
- [x] `web/layers/catalog/`: pages `index`, `san-pham/[slug]`, `danh-muc/[slug]`, `thuong-hieu/index`, `thuong-hieu/[slug]`, `tim-kiem`; CategoryMenu, ProductCardGrid, ProductSearch, EvidencedCommitments (productType has been in web-kit since ticket 03).
- [x] `utils/catalogApi.ts`: plain API functions taking a base URL. `composables/`: `useProductPage(slug)`, `useCategoryPage(...)`… wrap `useAsyncData` (keeping the keys) and return parsed data. Pages do not call `useAsyncData` directly.
- [x] The SWR `routeRules` for `/san-pham/**`, `/danh-muc/**` still work (configured in `web/nuxt.config.ts`).
- [x] The `seo.test.ts` test changes its import. Add tests for `catalogApi` if it has logic worth checking.
- [x] `pnpm smoke` green: HTML unchanged.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-28):**
- The layer pattern: `web/layers/<feature>/nuxt.config.ts` (only `defineNuxtConfig({})`) and `app/` with `pages/`, `components/`, `composables/`, `utils/`. Nuxt 4 picks up `layers/*` automatically, with nothing declared in `web/nuxt.config.ts`. Every file moved with `git mv`.
- `utils/catalogApi.ts`:
  - `catalogApi(fetch)` takes a fetch function that already knows the base URL and returns the functions `product`, `category`, `brand`, `brands`, `search`, `menu`; responses are parsed with shared schemas.
  - It takes a fetch function (not a base URL) so it is testable without Nuxt.
- `composables/useCatalog.ts`:
  - `useProduct`, `useCategory`, `useBrand`, `useBrands(key)`, `useNewestProducts`, `useProductSearch(key, query)`, `useSiteMenu`, wrapping `useAsyncData` over `catalogApi` with base URL `apiBase`.
  - Keys stay exactly as before (`product-<slug>`, `category-<slug>`, `brand-<slug>`, `brands`, `home-brands`, `home-latest`, `products-…`, `site-menu`), so the SSR payload and the cache do not change.
  - `$fetch` is cast to a plain function type, as `supportClient` already did, because Nitro's route types recurse too deeply with composed paths.
- Pages and `ProductSearch` no longer call `useAsyncData` or `$fetch`.
- The category menu in `layouts/default.vue` also moved to `useSiteMenu()`. The footer (`site-footer`: legal info and the page list) belongs to content, left for ticket 11.
- Configuration:
  - `web/tailwind.config.ts` adds `./layers/*/app/**/*.{vue,ts}` to `content`. Checked that 8 classes found only in layers make it into the built CSS.
  - ESLint turns off `vue/multi-word-component-names` for `web/layers/*/app/pages/**`, as for `web/app/pages`.
- Tests:
  - `seo.test.ts` changed its import path.
  - `catalogApi.test.ts` (4 tests): slug encoding, filters passed as query, the menu keeps only product types with categories, a body failing the schema raises an error.
- Checked locally:
  - Web tests 22/22; typecheck, lint green; `nuxt build` passes.
  - `pnpm smoke` 35/35, so customer page HTML still passes every check.
  - `pnpm e2e` 14/14 (the purchase flow goes through the product page and search).
