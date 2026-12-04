# 01: Shipping fees by province

**What to build:**
- The owner configures shipping fees in the admin: a default fee, per-province fees, a free shipping threshold.
- A new administrative catalogue (34 provinces, wards) shared by the API and web.
- A quote endpoint for the cart and checkout pages: takes the cart and province, returns each line's price, the shipping fee, the total; writes nothing.

**Blocked by:** —

**Status:** resolved

- [x] `@ecommerce/shared` has a static administrative catalogue (codes and names of provinces and wards per the catalogue in force from 01/07/2025, no district level) and a function checking that a province–ward pair is valid. The file's header comment names the data source
- [x] A shipping fee settings table: default fee, per-province-code fees, free shipping threshold (empty means no free shipping); VND, integers ≥ 0. Hand-written SQL migration, `schema.prisma` in sync
- [x] Admin API to read and edit the shipping fee settings: permission `price.edit`, goes through `audited()` with action `shipping.fee.update` (before/after). An edit that changes nothing writes no audit and returns 200
- [x] A pure shipping fee function: the province's own fee beats the default; a goods subtotal at or above the threshold makes the fee 0
- [x] `POST /api/checkout/quote`: takes the cart (variant id, quantity) and a province code (optional; without it no shipping fee is computed). Returns:
  - per line: current price, in stock or not, discontinued or not;
  - a ground shipping flag when there is a `ground_shipping_only` product;
  - shipping fee, goods subtotal, total due.

  Reads only from the published snapshot (CODING_STANDARDS "Public data").
- [x] Without a default fee configured, `quote` returns 503 "Cửa hàng chưa sẵn sàng nhận đơn" (the shop is not ready to take orders yet)
- [x] The web gets the administrative catalogue through `GET /api/shipping/regions` or imports it straight from shared. Pick one and record it in the decisions
- [x] The admin page "Phí giao" (shipping fees) sits in the right menu group of `ADMIN_MENU_GROUPS`, declaring permission `price.edit`
- [x] HTTP tests:
  - the province fee beats the default;
  - reaching the threshold makes shipping free;
  - no default fee means 503;
  - without `price.edit`, 403;
  - editing the settings writes an audit;
  - a wrong province code is rejected by field

**Decision to record when implementing:** shipping fees use the existing `price.edit` permission, since a shipping fee is a kind of price the customer pays (spec "Shipping fees").

**Implementation decisions (2026-11-02):**
- Permission: shipping fees use the existing `price.edit` (read and edit), since a shipping fee is a kind of price the customer pays. No new permission.
- Administrative catalogue source: the open dataset `thanglequoc/vietnamese-provinces-database` (MIT), file `json/full_json_generated_data_vn_units.json` at commit `15723a576946472d44ed3e81f2b89f652fd76885` (v5.2.0, generated 20/09/2026), built from the General Statistics Office's catalogue of administrative unit codes. 34 provinces, 3321 wards/communes/special zones, 2-digit province codes, 5-digit ward codes. The dataset is updated through resolution 388/NQ-UBTVQH16, so it includes changes after 01/07/2025 (e.g. Quảng Ninh, Bắc Ninh, Đồng Nai becoming cities).
- Generator script: `scripts/generate-regions.ts` (`pnpm generate-regions <json file> <commit>`, then run Prettier). The script's header comment gives the download command. It generates `shared/src/provinces.generated.ts` and `shared/src/wards.generated.ts`; each file's header comment names the source and commit.
- Bundle split: provinces live in the main export (`PROVINCES`, schema `ProvinceCode`, `provinceName`). Wards (about 120 KB) live in a separate entry `@ecommerce/shared/wards` (`wardsOf`, `wardName`, `isValidWard`), so pages do not load them. Ticket 03: the web imports them dynamically with `await import('@ecommerce/shared/wards')` on the checkout page; the API imports them directly to check province–ward pairs.
- The web uses the catalogue by importing it straight from shared. There is no `GET /api/shipping/regions`.
- Tables: `shipping_fee_setting` holds at most one row (check on `id`), with `default_fee` and `free_shipping_threshold` (nullable). No row means not configured. Table `shipping_fee_province` (key `province_code`, with `fee`). All INTEGER, check `>= 0`. Migration `20261102000100_shipping_fees`.
- Admin API: `GET` and `PUT /api/admin/shipping-fees`. `PUT` replaces the whole configuration (`ShippingFeeConfigRequest`: `defaultFee` required, `freeShippingThreshold` nullable, `provinceFees[]` without repeated provinces). Writes are locked with `pg_advisory_xact_lock`. The audit uses `shipping.fee.update` with `entityType`/`entityId` `shipping_fee`, before/after being `ShippingFeeConfig`. An edit that changes nothing returns 200 and writes nothing.
- Shared names for tickets 02/03, in shared:
  - `CartLine` (`variantId`, `quantity` 1–5) and `CartLines` (1–50 lines, one line per variant; repeated lines are rejected by field), with `MAX_QUANTITY_PER_VARIANT = 5` and `MAX_CART_LINES`;
  - `CheckoutQuoteRequest` (`lines`, optional `provinceCode`) and `CheckoutQuote` (`lines: QuoteLine[]`, `groundShippingOnly`, `subtotal`, `freeShippingThreshold`, `shippingFee`, `total`);
  - `ShippingFeeConfig`, `ShippingFeeConfigRequest`, the pure function `shippingFeeFor(config, provinceCode, subtotal)`.
- On the API side, ticket 03 reuses:
  - `requireShippingFeeConfig(db)` (throws 503 "Cửa hàng chưa sẵn sàng nhận đơn") and `readShippingFeeConfig` in `api/src/shipping/shipping-fees.ts`;
  - `cartVariants(db, ids)` in `api/src/checkout/live-variants.ts`, reading variants from the published version;
  - the router `checkoutRoutes(prisma, storage)` in `api/src/routes/checkout.ts`, mounted at `/api/checkout`. Ticket 03 adds `POST /` to this router.
- Each `QuoteLine` has:
  - `variantId`, `quantity`;
  - `product {slug,name}`: null when the product is no longer published;
  - `sku`, `attributes`, `image` (the variant's image, otherwise the first image);
  - `price`, `compareAtPrice`, `lineTotal`;
  - `discontinued`, `inStock`.

  A discontinued line has `discontinued: true` and a null price. A line counts as discontinued when: the variant is not in the published snapshot, the product was unpublished, the id does not exist, or the variant is in the `discontinued` state even though it has not been republished. The last case is the only read outside the snapshot, besides stock, per spec "check each line: … not discontinued". The response does not carry the price the customer saw: the cart page compares with the price stored in localStorage to flag lines whose price changed.
- `subtotal` only adds lines that can be bought (still on sale and in stock). The threshold is compared with this `subtotal`. Without `provinceCode` (cart page), `shippingFee` and `total` are null. Without a default fee, `quote` returns 503 even when no province is sent.
- `groundShippingOnly` is on when at least one buyable line belongs to a ground-shipping-only product.
- `PublicImage` in `shared/src/products.ts` is now exported for use in `QuoteLine`.
- Ticket 02 needs to add the variant `id` to `PublicProduct.variants`, because the product page only returns `sku` while the cart stores variant ids. This ticket does not do that.
- The admin page `/admin/shipping-fees` ("Phí giao") sits in a new "Bán hàng" (sales) menu group of `ADMIN_MENU_GROUPS`, permission `price.edit`. Tickets 07 and 10 add "Đơn hàng" (orders) and "Cần đối soát" (needs reconciliation) to this group. Audit labels were added to `auditLabels.ts`. The page has not yet been checked by eye in the running app.
- `shippingFeeFor` is only tested over HTTP, since shared has no test runner yet.

**Fixes after the whole-branch code review (see `implement-spec/review-fixes.md`):**
- A line's `inStock` in `POST /api/checkout/quote` is now computed against the line's quantity (`on_hand - reserved >= quantity`, function `enoughStockIds`), no longer "at least one left". A line without enough stock has `lineTotal: null` and is not counted in the subtotal. Still only a boolean.
