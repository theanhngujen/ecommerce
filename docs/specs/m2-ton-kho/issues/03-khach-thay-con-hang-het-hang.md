# 03: Customers see in stock / out of stock

**What to build:**
- Customers see whether the selected variant is in stock or out of stock. Out-of-stock variants are still selectable but greyed out with "Hết hàng" (out of stock). Opening a product page without `?sku=` preselects the first in-stock variant.
- Product cards carry a "Hết hàng" label when every shown variant is out. In-stock products sort before out-of-stock products in categories and search.
- Product/Offer structured data has `availability`. Customers never see quantities.

**Blocked by:** 01 (Stock per variant, adjustments and the stock ledger)

**Status:** resolved

- [x] Availability is read directly from `product_variant.on_hand` for variants in the published snapshot, not put into the snapshot (ADR 0006). Stock changes do not create a new product version. Update the "Published snapshot" section of `CODING_STANDARDS.md` to record this exception
- [x] `PublicProduct.variants[]` and `ProductCard` gain `inStock: boolean`. A variant is in stock when `on_hand > 0`; a product is in stock when at least one variant in the snapshot is in stock. The public API never returns quantities
- [x] `api/src/catalog/search.ts`: the order is SKU match first (unchanged), then in stock before out of stock, then the customer's chosen sort. Facets and totals unchanged. Out-of-stock products stay in the results
- [x] Product page: out-of-stock options are greyed out with "Hết hàng" but still selectable; without `?sku=` or with a wrong SKU, the first in-stock variant is selected (if all are out, the first variant); "Còn hàng" (in stock) or "Hết hàng" next to the price
- [x] Product cards (`ProductCardGrid`) carry a "Hết hàng" label. The "from X" price keeps its current calculation
- [x] `web/app/utils/seo.ts`: `Offer` has `availability` `InStock`/`OutOfStock`; `AggregateOffer` is `InStock` when at least one variant is in stock. Drop the existing "no availability yet" note
- [x] `scripts/smoke.ts` checks the in stock/out of stock label on the product page and `availability` in the JSON-LD
- [x] HTTP tests for:
  - correct `inStock` for variants and products after a stock adjustment; the public body contains no quantities;
  - out-of-stock products are still in search and sort after in-stock products, even when sorting by price;
  - a SKU match still comes first even when out of stock;
  - changing stock does not change the published version number;
  - an in-stock variant not in the snapshot (discontinued, or newly added and not yet published) does not make the product in stock

**Implementation decisions (2026-10-29):**
- `inStockIds(db, variantIds)` in `api/src/stock/stock.ts` is the only place the customer side reads stock; public routes call it only with variant ids taken from the snapshot.
- The search order adds an `EXISTS` expression joining `snapshot.variants` with `product_variant.on_hand > 0`, after the SKU priority. Facets and totals unchanged. No dedicated index yet; the product count is small.
- Product page: when choosing the variant each option leads to, if several variants match equally, prefer an in-stock one; an option shows "Hết hàng" when the variant it leads to is out. The availability label has `data-testid="availability"`.
- Fixed an old comment in `PublicProduct.commitments` (it has read from the snapshot since the M1 post-review fix, but the comment still said "read directly").
- Smoke: the seed receives stock for AM90-DEN-40 and leaves AM90-TRANG-41 out; 30/30 checks pass. The card test in `product-publishing.test.ts` adds `inStock: false`.
- The `swr: 60` cache stays: availability on the website may lag by up to about 60 seconds (ADR 0006).
- After code review (2026-10-29): dropped the strikethrough on out-of-stock options (easily mistaken for Discontinued), keeping only the greying and "Hết hàng"; added a test that an in-stock discontinued variant (no longer in the published version) leaves the product out of stock.
