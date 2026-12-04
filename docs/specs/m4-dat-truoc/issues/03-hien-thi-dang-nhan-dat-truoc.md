# 03: Customers see "Available for pre-order"

**What to build:**
- An out-of-stock variant that belongs to an open campaign with allocations left shows "Đặt trước" (pre-order) with the deposit and expected delivery time. Product cards have a "Đặt trước" label. An in-stock variant never shows pre-order.

**Blocked by:** 02

**Status:** resolved

- [x] The product API returns each variant's availability: `in_stock` | `preorder` (with the campaign id, deposit rate, expected delivery time) | `out_of_stock`. No quantities or allocations returned. The `preorder` conditions follow the spec exactly: published, in the published version, not discontinued, `on_hand - reserved = 0`, campaign open, allocations used < allocations
- [x] Product cards and search results have a pre-order flag when no variant is in stock but at least one is `preorder`. The "in stock" filter and the "in stock first" sort are unchanged (counting only in-stock goods)
- [x] JSON-LD `availability`: `InStock`, `PreOrder`, `OutOfStock`
- [x] Product page: a `preorder` variant has a "Đặt trước" label and button instead of "Thêm vào giỏ" (add to cart). The button leads to `/dat-truoc/<variantId>` (this page is built in ticket 04; for now it shows a not-yet-open notice)
- [x] HTTP tests: in stock gives `in_stock` even with a campaign; allocations used up, campaign closed by hand, past the closing deadline, discontinued, archived product give `out_of_stock`; the card flag and JSON-LD are right; the in-stock filter excludes pre-order goods

Spec: "Display for customers" section.

**Implementation decisions (2026-11-15):**
- `PublicProduct.variants[]` keeps `inStock` (used by the cart, checkout and product page), and adds `availability` (`VariantAvailability`) and `preorder` (`PreorderOffer` with `campaignId`, `depositPercent`, `deliveryFrom`, `deliveryTo`, or `null`). `ProductCard` gains `preorder: boolean`, only `true` when `inStock` is `false`. The two new schemas live in `shared/src/products.ts`, not `preorders.ts`, since `preorders.ts` already imports from `products.ts`.
- `preorderOffers(db, variantIds, now)` (`api/src/preorders/campaigns.ts`) is one SQL query, shared by the product page and lists. It reads the **current** state of variants and products, not the snapshot, like `inStockIds` and like the discontinued check at M3 checkout. So a variant discontinued after publishing stops being pre-orderable immediately, without republishing. The out-of-stock condition is written `on_hand - reserved <= 0`. The route also enforces: an in-stock variant has `preorder = null`.
- There is no separate "in stock" filter; there is only the in-stock-first sort in `search.ts`, which still considers only `on_hand - reserved > 0`, so nothing needed changing. A test checks that a pre-order-only product sorts after in-stock products, even when sorting by price descending.
- Archived products no longer have a page (404) or a card, so "archived gives `out_of_stock`" is checked by the product disappearing.
- Web:
  - the product page has a three-valued availability label; variant chips read "Đặt trước" or "Hết hàng" and only out-of-stock chips are dimmed; by default an in-stock variant is selected, then a pre-orderable one;
  - a pre-orderable variant has a block "Cọc X% … Giao dự kiến …" (deposit X% … expected delivery …) and a "Đặt trước" button (`data-testid="preorder-button"`) leading to `/dat-truoc/<variantId>`, instead of "Thêm vào giỏ";
  - product cards read "Đặt trước" instead of "Hết hàng" when `preorder`;
  - JSON-LD: in stock is `InStock`, otherwise a pre-orderable variant gives `PreOrder`, otherwise `OutOfStock` (`web/test/seo.test.ts`);
  - a placeholder page `/dat-truoc/[variantId]` (`noindex`) says "coming soon"; ticket 04 replaces it with the form. `scripts/smoke.ts` gains a check for this page.
- Tests: `api/test/preorder-availability.test.ts` (9 tests). `product-publishing.test.ts` matches product cards exactly, so `preorder: false` had to be added to the expectation; this is a new field, not a behaviour change. The whole API suite (43 files, 477 tests) and web tests (12) pass.
- **`pnpm smoke` not yet run and not yet viewed in a browser.** The Nuxt typecheck passes.
