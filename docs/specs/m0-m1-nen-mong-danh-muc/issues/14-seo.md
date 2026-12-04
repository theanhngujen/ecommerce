# 14: SEO

**What to build:** Product pages, category pages, brand pages and content pages are read well by search engines:
- SSR rendering, with correct meta tags and canonical;
- short caching with `routeRules` for category and product pages;
- a sitemap generated from published products, categories, brands and content pages;
- schema.org Product/Offer structured data on product pages.

**Blocked by:** 11 (Publishing, archiving and the product detail page), 12 (Search, filters, facets, sorting)

**Status:** resolved

- [x] Every public page has a title, description, canonical and Open Graph. Variant pages (URLs with an SKU) have a canonical pointing to the product page
- [x] Search result pages and URLs with filters are marked `noindex`, to avoid duplicate content
- [x] `routeRules` short-cache category and product pages. `/admin/**` is not cached and not indexed
- [x] The sitemap contains only published content and updates on publish or archive. A robots.txt blocks `/admin` and `/api`
- [x] Product pages have Product/Offer structured data with VND prices (a price range when there are several variants), brand and images. `availability` is not declared yet (added in M2)
- [x] HTTP tests for:
  - the sitemap contains only published content;
  - the structured data takes the right on-sale variant prices, if this data is built on the API side

**Implementation decisions (2026-10-23):**
- Absolute URLs are built from `runtimeConfig.public.siteUrl` (`NUXT_PUBLIC_SITE_URL`; docker compose takes it from `SITE_URL` like the API). The composable `useSeo({ title, description, canonicalPath?, image?, noindex? })` (`web/app/composables/useSeo.ts`) sets title, description, canonical, `og:title|description|url|type|image` and `robots`; every customer page uses it. The canonical defaults to the path without its query.
- Canonical/noindex: product pages and every `?sku=` variant canonicalise to `/san-pham/<slug>`. `/tim-kiem` is always `noindex, follow`. Category and brand pages with search, filters or sorting (`q, type, minPrice, maxPrice, sort, attr.*`; `isFilteredListing` in `web/app/utils/seo.ts`, sharing the parameter list with `ProductSearch`) are `noindex, follow` and canonicalise to the base page; paging alone `?trang=N` stays indexable, the canonical keeping `?trang=N`. Customer account pages (sign-in, sign-up, …) are `noindex`.
- Descriptions: products take the description from the snapshot (cut to 160 characters), otherwise "<name> của <brand>, giá từ <price>" (<name> by <brand>, from <price>); content pages take the plain text of the markdown (`markdownText`); brands take their description; categories are built from the name and product group.
- `routeRules`: `/san-pham/**`, `/danh-muc/**` are `swr: 60` (cached on the Nuxt server, the key including the query, error pages not cached), so publishing/archiving shows on these pages within about 60 seconds at most. `/admin/**`: `cache-control: no-store`, `x-robots-tag: noindex, nofollow`.
- Sitemap: public API `GET /api/sitemap` (`Sitemap { entries: { path, lastModified }[] }` in shared; route `api/src/routes/public-sitemap.ts`): products by the published version's slug (`lastModified` = publish time), categories visible to customers (the same hide-the-whole-subtree rule as category pages), visible brands, published content pages. Read on every call so it changes as soon as something is published or archived. Website: server routes `/sitemap.xml` (adding `/`, `/thuong-hieu`) and `/robots.txt` (blocking `/admin`, `/api`, pointing to the sitemap) in `web/server/routes/`. No permissions added.
- Structured data is built in the web (`productJsonLd`) from `PublicProduct`, which already comes from the snapshot: `Product` with `brand`, `image` (original images), `mpn` (model code), `offers` being an `Offer` for one variant, an `AggregateOffer` (`lowPrice`, `highPrice`, `offerCount`, VND) for several. No `availability`. Since it is not built on the API side it is checked by smoke instead of an HTTP test.
- Open item from ticket 11 (redirecting old slugs): `GET /api/products/:slug` with a slug that a published product used to have returns that product with its current slug; a slug in use by a product prefers that product; archived products are 404. The `/san-pham/[slug]` page redirects 301 to the current slug (keeping the query). Changing category or brand slugs has no redirect yet (slug history is not stored).
- `scripts/smoke.ts`: adds checks for canonical, Open Graph, description, `noindex`, JSON-LD, cache headers, `/sitemap.xml`, `/robots.txt`, `/admin` headers. No smoke check for the old-slug 301 redirect yet (the API side has an HTTP test).
- Still open: no website name (`og:site_name`) and no default Open Graph image for pages without images; the home page is still the system status page.
