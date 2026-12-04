# 06: Arriving goods are allocated to pre-orders

**What to build:**
- When the warehouse records a stock receipt, each variant's goods are held immediately for waiting deposit-paid pre-orders, in deposit order, unit by unit; only the rest becomes in-stock goods. A fully held order becomes "arrived", gets a remaining balance deadline, and the customer gets an email. The warehouse can preview the allocation before recording.

**Blocked by:** 05

**Status:** resolved

- [x] Order lines have `reserved_quantity` (0 ≤ x ≤ quantity). For `standard` orders it equals `quantity` when goods are held (the migration fills it for old orders currently holding goods). `preorder` orders have `arrived_at`, `remainder_due_at`
- [x] Recording a stock receipt (every receipt, not tied to a campaign): in the same transaction, through the stock module, after adding `on_hand`, allocate per the spec's "Arriving goods" section. Lines are sorted by `deposit_paid_at` then order number; each line adds to `reserved_quantity` and the variant's `reserved`. Orders awaiting deposit get nothing
- [x] A line just fully held → `arrived_at` = now, `remainder_due_at` = `arrived_at` + the captured days, an order event (actor: system), the "Hàng đã về" (goods arrived) email (remaining balance, deadline, order page link)
- [x] Stock adjustments and opening stock do not allocate. Adjusting below `reserved` gives 409, listing pre-orders holding goods too
- [x] Preview: for the lines to be received, returns the quantity to be held for pre-orders, the number of orders involved, the quantity becoming in-stock goods; writes nothing. The admin stock receipt form shows this before confirming
- [x] The order pages (customer and admin) show arrived / quantity and the deadline
- [x] HTTP tests: A(2) B(3) C(1), receiving 4 → A complete, B 2/3, C 0, no new in-stock goods; receiving 2 more → B complete, C complete; receiving a surplus → the surplus becomes `in_stock`; orders awaiting deposit are skipped; the preview matches the actual result; one email per completed order; adjustments do not allocate; the adjustment 409 lists pre-orders

Spec: "Arriving goods" section, ADR 0013.

**Implementation decisions (2026-11-16):**
- Migration `20261116000300_preorder_arrivals`:
  - `order_line.reserved_quantity` (default 0, check `0..quantity`). The backfill step: lines of in-stock orders currently holding goods (awaiting payment, or paid but not handed over) get `reserved_quantity = quantity`. The backfill was test-run on 2026-11-16 on a temporary Postgres stopped at the previous migration (see the end of the ticket).
  - `order.arrived_at` and `remainder_due_at`, with the check `order_arrival_check`: both empty, or a deposit-paid pre-order has both and the deadline is after arrival.
  Compared against the schema on a temporary Postgres: no drift.
- **`reserved_quantity` is always the quantity actually held** for the line:
  - M3 checkout writes `quantity` (the hold runs first in the same transaction);
  - restoring an in-stock order from reconciliation sets it back to `quantity`;
  - stock receipts add to it gradually for pre-orders;
  - cancellation releases **exactly the held quantity** then sets it to 0 (replacing ticket 04's "skip pre-orders" branch, now removed);
  - handover releases `reserved_quantity` instead of `quantity` then sets it to 0.
  `ordersHoldingVariant` (the list of order numbers in the stock adjustment 409) now only reads `reserved_quantity > 0`, so it includes pre-orders that have goods held, and not orders awaiting deposit.
- `api/src/preorders/arrivals.ts`:
  - `planArrivals(db, received, { lock })`: for each variant, takes the lines of `processing` + `deposit_paid` pre-orders still short of goods, sorted by `deposit_paid_at` then order number, allocating unit by unit until the received goods run out. With `lock`, locks those lines `FOR UPDATE OF l`, after `changeStock` has locked the variant.
  - `applyArrivals(tx, mail, plans, receiptId)`: adds to the variant's `reserved` and the line's `reserved_quantity`, recording a `stock_allocated` event per allocation. An order whose every line is complete gets `arrived_at = now`, `remainder_due_at = now + remainder_days` days, an `arrived` event and the "Hàng đã về cho đơn đặt trước #…" (goods arrived for pre-order #…) email (remaining balance, deadline in Vietnam time, order page link with a fresh token; a draft awaiting the business owner's approval).
- Stock receipts: call `planArrivals` + `applyArrivals` right after `changeStock`, in the same `audited()` transaction. The `stock.receipt.create` audit also has `preorderAllocations` (SKU, order number, quantity) and `arrivedOrderCodes` when goods are allocated. Stock adjustments and opening stock do not go through this path.
- `POST /api/admin/stock/receipts/preview` (`stock.adjust`): checks SKUs like recording a receipt (extracted into `resolveLines`), returning per line `forPreorders`, `preorderOrders`, `ordersCompleted`, `toStock`. No locks, writes nothing.
- `OrderPreorder` gains `arrivedQuantity`, `quantity`, `arrivedAt`, `remainderDueAt`. `arrivedQuantity` equals `quantity` once fully arrived, so it stays right after handover sets the held quantity to 0.
- Web:
  - the stock receipt form has a "Xem trước phần chia" (preview allocation) step: the first click calls the preview and shows a "Giữ cho đơn đặt trước" (held for pre-orders) column; editing any line requires previewing again; a second click records;
  - the customer order page shows "Đã về x/y" (arrived x/y) or "Hàng đã về đủ" (all goods arrived) with the deadline;
  - the admin order page has an arrival line with the full arrival time and deadline;
  - labels for the new events.
- Tests: `api/test/preorder-arrivals.test.ts` (7 tests). M3's handover and cancellation tests already cover `reserved_quantity` being written and released correctly for in-stock orders. The whole API suite (46 files, 506 tests) and web tests (12) pass.

**Checking the migration backfill (2026-11-16, after review):**
- A temporary Postgres 17, running migrations up to `20261116000200_order_deposit_paid_at`. Inserted 9 orders, one line each: in-stock awaiting payment, paid not packed, packing, handed over, delivered, failed delivery, cancelled; pre-order awaiting deposit, deposit paid. Foreign keys were disabled in the insert session (`session_replication_role = replica`) to avoid building products; check constraints still ran.
- Ran `20261116000300_preorder_arrivals`: the three orders holding goods (awaiting payment, paid not packed, packing) got `reserved_quantity = quantity`; the other six got 0. Correct in every case; the new check constraints raised no error on old data.
- After deploying to the real DB, run this query to make sure the variants' reserved quantity matches the sum of order lines (the result must be 0):
  `SELECT count(*) FROM product_variant v WHERE v.reserved <> COALESCE((SELECT SUM(l.reserved_quantity) FROM order_line l WHERE l.variant_id = v.id), 0);`
