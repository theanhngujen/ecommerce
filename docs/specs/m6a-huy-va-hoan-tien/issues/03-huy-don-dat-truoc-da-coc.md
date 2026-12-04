# 03: Cancelling deposit-paid pre-orders, forfeited deposits, redistributing arrived goods

**What to build:**
- Sales staff can cancel a pre-order that is deposit paid, or paid in full but not yet handed over. The refund amount is decided by staff according to the reason (forfeited deposit). "Supply failed" always refunds in full.
- Goods held for the cancelled order go to the next waiting order for the same variant in deposit order. With no waiting order, the goods become in-stock goods.
- The order's allocation is given back to the campaign.

**Blocked by:** 02

**Status:** resolved

- [x] Ticket 02's cancel function gains a `preorder` branch: the order line's `reserved_quantity > 0` is redistributed to waiting orders by the same rules as `planArrivals`/`applyArrivals` (ADR 0013), with `FOR UPDATE` locks. The rest is released from holding. A waiting order that becomes complete counts as arrived (remaining balance deadline, order event, "Hàng đã về" (goods arrived) email).
  - If needed, extract the allocation core of `arrivals.ts` so stock receipts and order cancellation share it. Never copy the logic elsewhere.
- [x] Orders with an overdue remaining balance can be cancelled with `remainder_overdue`. No auto-cancel job.
- [x] The admin cancel dialog: for pre-orders, shows the deposit received and a reminder to refer to the pre-order policy. Choosing "supply failed" locks the refund amount field at the full amount.
- [x] The "Đơn đã hủy" (order cancelled) email has a pre-order variant: stating the amount not refunded when a deposit is forfeited.
- [x] HTTP tests:
  - cancelling a `deposit_paid` order not yet arrived: stock unchanged; the campaign allocation freed; the voucher redemption freed;
  - cancelling an arrived order: goods go to the next waiting order in deposit order; that order gets a deadline and an email; with no waiting order they become in-stock goods (in stock);
  - partly held orders are split correctly;
  - forfeited deposit: a refund amount < deposit with a note works, with a refund of the right amount;
  - `supply_failed` with an amount other than the full amount gives 400;
  - a fully paid pre-order not yet handed over can be cancelled, the refundable amount covering both transactions.

Spec: "Cancelling orders that have received money" section (releasing pre-order goods), ADR 0013.

**Implementation decisions (2026-11-17):**
- `cancelPaidOrder` drops the 409 block for pre-orders. Before releasing goods, the function remembers the lines' held quantities.
- Order of work, all in the same transaction:
  1. release goods;
  2. set the order `cancelled`;
  3. `planArrivals(..., { lock: true })` allocates the quantity just released. The order is already `cancelled`, so it does not take its own goods back;
  4. `applyArrivals` holds goods for the waiting orders, records `stock_allocated`, and marks completed orders as arrived (deadline, "Hàng đã về" email);
  5. the rest becomes in-stock goods.
- The allocation core is not copied elsewhere:
  - `applyArrivals` takes `source: { receiptId } | { fromOrderCode }` instead of `receiptId`, and records `source` in the `stock_allocated`/`arrived` events;
  - the stock receipt route passes `{ receiptId }`.
- The `order.cancel_paid` audit also has `reallocated` (order number, variant, quantity) and `arrivedOrderCodes` when goods are redistributed.
- The campaign allocation frees itself, since allocations count non-cancelled orders (`usedAllocations`).
- After commit, the route cancels every payment link of the order (`cancelPaymentLinks`), so the customer cannot pay the remaining balance of a cancelled order. Money arriving afterwards becomes Needs reconciliation as in M3.
- The "Đơn đã hủy" email:
  - pre-orders mention the "chính sách đặt trước" (pre-order policy);
  - a partial refund adds the line "Phần không hoàn: …" (amount not refunded);
  - a refund of 0 says "không được hoàn tiền theo chính sách đặt trước…" (no refund under the pre-order policy).
- Web:
  - the cancel button for orders that have received money is open to pre-orders too;
  - `AdminCancelPaidForm` shows the deposit and the pre-order policy reminder;
  - `OrderView` and the payment result page (`don-hang/[code].vue`) treat an order as awaiting the remaining balance only while it is still `processing`. A cancelled order keeps payment status `deposit_paid` (ADR 0014), so previously it would wrongly show the pay button.
- Test `api/test/preorder-cancel-paid.test.ts` (8 tests). "The voucher redemption is freed" has no separate test for pre-orders: pre-orders and in-stock orders share the mechanism (redemptions count non-cancelled orders, M5), already tested in `order-cancel-paid.test.ts`.
- The UI has not been tried in a browser; E2E is in ticket 07.
