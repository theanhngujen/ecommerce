# Fixes after the whole-branch M3 code review (2026-11-03)

Review of `git diff 1fc8bb2...spec/m3-mua-hang`, two axes (Standards, Spec). Ticket 14 (E2E) was not part of the review.

## Must fix

1. **Tests check results through prisma even though HTTP exists** (CODING_STANDARDS "Tests"). Switch to reading through `GET /api/admin/orders/:code` (`history`, `payments`, `reconciliation`) or `GET /api/admin/reconciliation`:
   - `api/test/payments.test.ts:23-32`, `:233` (SQL reading `payment_transaction`, `reconciliation_item`);
   - `api/test/order-cancel.test.ts:121-122` (`reconciliationItem.findMany`), `:166, 221, 253` (`orderEvent.findMany`);
   - `api/test/checkout.test.ts:324-327`: keep the SQL trigger test, read the "created" event over HTTP.
   Drop the outdated "no API yet (ticket 07/10)" comments.
2. **Admin order history shows every staff action twice** (`api/src/orders/admin-order.ts:36-55` merges `order_event` + `audit_log`; cancel, prepare, handover, delivered, delivery failed, restore and closing reconciliation all write both). Fix so each action shows one row, still with the staff member's name. The audit log stays as is on the Audit log page. With a test.
3. **Repeated admin order cancellation returns 204 with no body** (`api/src/routes/admin-orders.ts:87-106`). Per CODING_STANDARDS "nothing changed means nothing written… return the current state with 200": return `AdminOrder` 200 (like the fulfillment routes), even when the order was already cancelled. Update the admin web to use the response. Repeated fulfillment transitions stay 409 (kept, treated as a concurrency check).
4. **Webhook returns an untyped body** (`api/src/routes/payments.ts:46`): add a shared schema for `{ success: true }` and type it.
5. **Full payment after an underpayment leaves an orphan reconciliation item** (`api/src/payments/record-payment.ts:75-101`): the order becomes `paid` thanks to the second payment but the first payment's `amount_mismatch` item stays `open` and shows on the dashboard. When an order becomes `paid`, close the order's open `amount_mismatch` items with a new resolution (e.g. `settled_by_payment`, a migration adding the enum value, a web label), recording an order event. With a test.
6. **Missing test**: `GET /api/admin/orders/:code` without `order.view` returns 403 (use a staff member stripped of every role, as in `admin-dashboard.test.ts`).
7. **`quote` reports in-stock regardless of quantity** (`api/src/routes/checkout.ts:58,64`): compute a line's `inStock` as `on_hand - reserved >= quantity` so the cart and checkout pages report shortage before placing the order (spec "return each line with its current price, whether in stock"; user story 12). Still expose no stock figures. Update tests and the web label if needed ("Không đủ hàng", not enough stock).
8. **Ward and Province fields on `/dat-mua`**: the label wraps the `<select>`, so the accessible name mixes in option text (getByLabel('Tỉnh/thành') matches both fields). Use `for`/`id` instead of wrapping.
8b. **Accessible name of the header cart link** reads "Giỏ hàng , 1 món" (an extra space before the comma): fix it to read "Giỏ hàng, 1 món" (cart, 1 item).

## Worth merging (judgement call, do if it stays small)

9. `notFound` "Không tìm thấy đơn hàng" (order not found) is declared in 4 files (`orders.ts:91`, `admin-order.ts:8`, `admin-orders.ts:22`, `payments.ts:12`) and the order code regex `/^\d{1,9}$/` repeats (`admin-order.ts:15`, `orders.ts:98,113`, `admin-orders.ts:29,36`): one shared `parseOrderCode()`/`orderNotFound()`.
10. The four fulfillment routes (`admin-orders.ts:108-172`) copy each other, the before/after states are declared in the route while the source states are declared in `fulfill-order.ts`: have each transition function return before/after for the audit, and the routes use one helper.

## Not fixed, recorded for the owner
- Money arriving after the reservation deadline but before the expiry job runs (at most about 1 minute) still makes the order paid (ticket 05's choice; the goods are still reserved).
- A customer underpays then transfers the full amount again: the total received exceeds the order total, so the order is flagged and expires, and cannot be restored because the spec requires "total received exactly equals total due". Accounting handles it outside the system.

## Fixed

1. Done. `payments.test.ts`, `order-cancel.test.ts`, `checkout.test.ts` read results over HTTP; SQL remains only in the trigger tests and the pg-boss queue. The "no API yet" comments are gone.
2. Done. `history` holds only order events, one row per action; the `source` field is gone. Tests read before/after through `/api/admin/audit`.
3. Done. Admin cancel returns `AdminOrder` 200, even for an order already cancelled; the web uses the response.
4. Skipped, the route will be replaced when switching to ZaloPay.
5. Done. `settled_by_payment` (migration `20261103000100`, web label), recorded in the `paid` event rather than a new event type so each action is still one row.
6. Done. The 403 test is in `admin-orders.test.ts`.
7. Done. `enoughStockIds`, cart label "Không đủ hàng, hãy giảm số lượng hoặc bỏ khỏi giỏ" (not enough stock, reduce the quantity or remove it from the cart).
8. Done. Uses `for`/`id`, keeps `name=province`, `name=ward` for E2E.
8b. Done. The name is set with `aria-label` on the link (when composed from spans in a flex container the browser inserts a space); E2E compares the exact string.
9. Done except `routes/payments.ts` (the route will be replaced when the gateway changes). The regex in `searchWhere` stays, because that is a search box, not an order code from a URL.
10. Done. Transition functions return `FulfillmentAudit`, routes use a `transition` helper.
