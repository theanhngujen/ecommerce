# 01: Stock per variant, adjustments and the stock ledger

**What to build:**
- Each variant has an on hand quantity in a single warehouse. Every stock change leaves a line in an append-only stock ledger: who, when, why, how much up or down and the on hand after the change.
- Staff with the `stock.adjust` permission adjust one variant's stock with a reason: stocktake (enter the actual count), damaged or lost (enter the decrease), other (an increase or decrease, note mandatory).
- Staff view the stock list and the stock ledger in the admin; the product editor shows each variant's stock.

**Blocked by:** none (builds on M0+M1)

**Status:** resolved

- [x] Migration: an `on_hand INTEGER NOT NULL DEFAULT 0` column on `product_variant` with check `on_hand >= 0`; a `stock_movement` table (variant, `seq`, kind `receipt | adjustment | opening`, non-zero signed `quantity`, `on_hand_after`, adjustment reason, note, staff member, timestamp), append-only through a trigger blocking UPDATE, DELETE, TRUNCATE. Reason enum `stocktake | damaged | lost | other`. A stock receipt reference column may be created now for ticket 02, or left for ticket 02 to add
- [x] The `stock.adjust` permission in `@ecommerce/shared`, granted to `warehouse` (the owner has everything)
- [x] A single function in the stock module changes stock: it locks variant rows `FOR UPDATE` in id order, updates `on_hand`, writes the ledger line, inside the `audited()` transaction. Later tickets and M3, M6 reuse this function
- [x] `POST /api/admin/stock/adjustments` (needs `stock.adjust`):
  - `stocktake` takes `countedQuantity >= 0` and computes the difference; a count equal to current on hand writes no ledger line and no audit, returning 200 with the current state;
  - `damaged`, `lost` take a positive integer `quantity` as the decrease;
  - `other` takes a non-zero signed `quantity`, `note` mandatory;
  - every request sends `expectedOnHand`; if current on hand differs, 409 `CONFLICT` with the new on hand, writing nothing;
  - a result making on hand negative gives 409 with a per-field error;
  - works for every variant, including those of draft or archived products and discontinued variants;
  - audit `stock.adjust` (SKU, on hand before and after, reason, note)
- [x] `GET /api/admin/stock` (needs `catalog.edit`, `price.edit` or `stock.adjust`): variants with product, brand, product type, status and `onHand`; search by SKU or product name, filter by product type, brand, variant status; sort by on hand ascending/descending or by name; paged
- [x] `GET /api/admin/stock/movements` (same view permission): filter by variant, kind, time range; newest first; paged
- [x] `AdminProductDetail` also returns `onHand` for each variant
- [x] Input/output schemas in `shared/src/stock.ts`
- [x] Admin: a **Kho** (Warehouse) menu group with a Stock page (list, filters, an adjust button opening a per-variant form that keeps `expectedOnHand` from when it opened) and a Stock ledger page; the product editor shows each variant's stock (read-only) with a link to that variant's ledger. Menu by permission. A Vietnamese label for the `stock.adjust` action in `web/app/utils/auditLabels.ts`
- [x] HTTP tests for:
  - a stocktake computes the right difference and `on_hand_after`; a stocktake equal to current on hand writes no ledger line or audit;
  - damaged/lost decrease correctly; `other` without a note is rejected;
  - going negative gives 409; a mismatched `expectedOnHand` gives 409 and writes nothing;
  - two concurrent decreases on the same variant do not make on hand negative;
  - without `stock.adjust`, 403; with `catalog.edit` or `price.edit`, stock and the ledger are viewable;
  - there is no way to edit or delete ledger lines;
  - filtering the ledger by variant, kind, time

**Implementation decisions (2026-10-29):**
- Stock module: `changeStock(tx, actorId, variantIds, plan)` in `api/src/stock/stock.ts`. The function locks the variants `FOR UPDATE` by id, calls `plan(locked)` to decide the `StockChange`s from the locked on hand, then updates `on_hand` and writes `stock_movement`; negative on hand throws 409 at `change.path`. Stock receipts (02), opening stock (05) and later milestones go through this function.
- Migration `20261029000100_stock_ledger`. No stock receipt reference column yet; ticket 02 adds it. Check constraints: `quantity <> 0`, `on_hand_after >= 0`, and a reason if and only if the kind is `adjustment`.
- `POST /api/admin/stock/adjustments` returns the variant's `StockItem`: 201 when a ledger line is written, 200 when nothing changed (a stocktake equal to current on hand). On hand changed relative to `expectedOnHand` returns 409 with an error on the `expectedOnHand` field, the message giving the new on hand.
- `AdminVariant` is unchanged; only `AdminProductDetail.variants[]` gains `onHand`, so variant edit responses do not change.
- The `warehouse` role gains `stock.adjust`; the `/me` test for the warehouse role was updated.
- Admin: `/admin/stock` (stock, filters, an adjustment form previewing on hand after saving) and `/admin/stock/movements` (accepts `?variantId=`). The `admin.vue` menu now picks the active item by the longest matching path, so `/admin/stock/movements` does not also light up the Stock item.
- The Warehouse pages have not been looked at in the running app yet.
- After code review (2026-10-29): the shared error body (`ApiErrorBody`) gains an optional `error.details`; the 409 for changed on hand returns `details: { onHand }`, and the adjustment form takes the new on hand and clears the entered figure. How figures are entered per reason (`ADJUSTMENT_INPUT`, `adjustmentDelta`) and the stock view permission set (`STOCK_VIEW_PERMISSIONS`) moved into `shared/src/stock.ts`, shared by API and web.
