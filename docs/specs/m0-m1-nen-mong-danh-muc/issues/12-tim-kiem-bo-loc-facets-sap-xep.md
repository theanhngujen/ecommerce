# 12: Search, filters, facets, sorting

**What to build:**
- Customers search products in Vietnamese without diacritics ("giay da" finds "giày da"), by part of a name, or by model code and SKU. Small typos still give results.
- Customers filter by price range and by the attributes specific to the product group being viewed. Filters show the number of products for each value (facets).
- Customers sort by newest or by price, and page through. Everything works well on a phone.

**Blocked by:** 11 (Publishing, archiving and the product detail page)

**Status:** resolved

- [x] Keyword search:
  - normalise away diacritics with `unaccent`, combining full-text with trigram similarity over product name, brand name and model code;
  - matching GIN indexes;
  - search data is updated when a product or variant changes
- [x] Exact or prefix SKU matches are ranked at the top
- [x] Filter by brand, by category (including subcategories) and by price range. The price range is compared against on-sale variant prices
- [x] Filter by the attributes marked `filterable` in the schema of the product group being viewed; both product-level and variant-level attributes can be filtered. Filtering gender Men or Women also includes Unisex products; facets still count Nam / Nữ / Unisex separately
- [x] The Men / Women menus on the website lead to result pages filtered by the matching gender (ADR 0004)
- [x] Results come with facets: the selectable values and the count of each, for the product group being viewed, plus the lowest and highest price
- [x] Sorting `newest | price_asc | price_desc`; paged. Only `published` products are returned
- [x] The website has a search box, a results page, a drawer-style filter on phones, and filters + sorting reflected in the URL so they can be shared
- [x] HTTP tests for:
  - "giay" finds "Giày";
  - searching part of a name and small typos still give results;
  - SKUs come first;
  - price filtering uses variant prices;
  - facets match the product group being viewed;
  - filtering gender Men includes Unisex products, not Women's products;
  - draft or archived products do not appear;
  - the sort orders and paging are right

**Implementation decisions (2026-10-23):**
- Search reads the published version (CODING_STANDARDS "Public data", published snapshot): table `product_search` (migration `20261025001200_product_search`), one row per visible product, built from the `product_version` of `live_version_id` and the current brand name. Column `document` (name + brand + model code through `search_normalize` = `lower(unaccent(...))`), `tsv` (configuration `simple`; name, model code weight A, brand B), `skus` (on-sale SKUs, surrounded by spaces); GIN on `tsv`, GIN `gin_trgm_ops` on `document` and `skus`. Only triggers write the table: when `product.live_version_id` changes (publish, republish, archive) and when a brand is renamed. So "updated when a product or variant changes" means when the change is published, like all customer-visible data (ticket 11). Filters and facets read `product_version.snapshot` directly (SQL function `attribute_values`).
- Keyword matching: full-text prefix matching per word (`search_prefix_query`), or trigram `word_similarity` ≥ 0.6 (operator `<%`, pg_trgm's default threshold), or SKU prefix. Exact SKU matches rank first, then SKU prefix matches (keywords of 3 characters or more), then by `sort`; a keyword without `sort` orders by relevance (ts_rank / word_similarity). Without a keyword, most recently published first by default.
- API: `GET /api/products` extended, returning `ProductSearchResult` (`ProductCardList` + `productType` + `facets { productTypes, attributes, price }`). `ProductListQuery` parameters: `q, category, brand, type, minPrice, maxPrice, sort (newest|price_asc|price_desc), page`; attribute filters are `attr.<key>=<value>`, repeatable (`ATTRIBUTE_FILTER_PREFIX`, `attributeFiltersOf` in shared). Several values of one attribute are OR, different attributes AND. Empty fields (`minPrice=`) mean no filter; wrongly typed values are 400 by field.
- The product group being viewed = the category's group, otherwise `type`. When undetermined (general search, brand pages, the Men/Women menus) only `gioi_tinh` (common to every schema) can be filtered and has a facet, plus a `productTypes` facet to narrow down. Keys that are not `filterable` in the current group are ignored without error (old URLs still open after a schema change).
- Price and variant-level attributes must match on the same on-sale variant. Cards still show the lowest "from" price; sorting by price uses the "from" price. Each attribute's facet counts products matching every filter except itself; `facets.price` is the lowest/highest variant price with the price filter removed. Enum values follow schema order, others alphabetical (numbers compared by value).
- Gender (ADR 0004): filtering Men or Women adds Unisex to the value set; the facet still counts Nam / Nữ / Unisex separately.
- Web: a search box (`role="search"`, GET form) and the Men / Women menus (`/tim-kiem?attr.gioi_tinh=Nam|Nữ`) at the top of every page; the `/tim-kiem` page; a `ProductSearch` component shared by `/tim-kiem`, `/danh-muc/[slug]`, `/thuong-hieu/[slug]`: sort options are links, filters a GET form inside a `<details>` drawer (usable without JavaScript; with JavaScript it updates the URL in place), every choice lives in the URL, paging `?trang=`. `scripts/smoke.ts` adds checks for diacritic-free search, SKU search, Men/Women filtering, filters on category pages.
- No permissions added (public API only).
- **Needs owner confirmation**: the typo threshold (0.6) and the 3 character minimum for SKU prefix matching; that without a product group selected only gender, price and product group can be filtered.
