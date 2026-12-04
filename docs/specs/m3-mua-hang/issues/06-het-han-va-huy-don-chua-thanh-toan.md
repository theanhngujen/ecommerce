# 06: Expiry and cancellation of unpaid orders

**What to build:**
- An order unpaid after 15 minutes cancels itself and releases the goods.
- Customers cancel an unpaid order themselves through the token link or in their account. Staff cancel on the customer's behalf when the customer calls to drop it.
- Money arriving after an order was cancelled needs reconciliation; the order stays cancelled.
- The simulated gateway has a "Giả lập hết hạn" (simulate expiry) button.

**Blocked by:** 05 (Recording payments)

**Status:** resolved

- [x] One cancellation function shared by expiry, customer cancellation and staff cancellation:
  - lock the order; only cancel orders still `pending_payment`, a paid order returns 409;
  - release the reservation;
  - record an order event with the right actor;
  - call the gateway to cancel the link; an error cancelling the link is only logged, not blocking.

  Running again on a cancelled order changes nothing.
- [x] Expiry has two mechanisms:
  - when the order is created, queue a pg-boss job `expire-order` running exactly at the deadline;
  - a periodic job every minute sweeps `pending_payment` orders past their deadline.

  The job only cancels orders past the deadline relative to `now`.
- [x] Cancel endpoints:
  - guests: `POST /api/orders/:code/cancel?token=…`;
  - signed-in customers: `POST /api/account/orders/:code/cancel`, only their own orders, someone else's order returns 404;
  - staff: `POST /api/admin/orders/:code/cancel`, needs `order.fulfill`, goes through `audited()`. The admin cancel button is in ticket 07.
- [x] Add a test for the money-after-cancellation branch: needs reconciliation `paid_after_cancel`
- [x] Web:
  - a cancel button in `OrderView`, shown only while the order awaits payment;
  - attach the button to the order page by token, and to the account order page if ticket 11 already has it (if not, ticket 11 attaches it);
  - an expired order is shown clearly, with a button back to the cart;
  - the simulated gateway has a "Giả lập hết hạn" button.
- [x] No email when an order expires or the customer cancels
- [x] Tests. The expiry job is called directly with a future `now`, results checked over HTTP:
  - expiry releases the reservation and cancels the link; running again changes nothing; paid orders and orders not yet due are untouched;
  - customers can cancel by token and by account; a wrong token or someone else's order cannot cancel; a paid order cannot be cancelled;
  - staff cancellation needs `order.fulfill` and writes an audit;
  - money after cancellation: needs reconciliation, the order stays cancelled

**Implementation decisions (2026-11-02):**
- Migration `20261102000600_order_cancellation`: enum `order_cancel_reason` (`expired | customer | staff`), columns `order.cancel_reason` and `order.cancelled_at`; check `order_cancellation_check`: a reason exists if and only if `status = cancelled`. Ticket 10 (restoring orders) reads `cancelReason`. Building a cancelled order with prisma must now set both columns.
- Shared: `OrderCancelReason`; `PublicOrder` gains `cancelReason`, `cancelledAt`. `SimulatedExpiryRequest { orderCode }` in `shared/src/payments.ts`. New permission `order.fulfill` (owner, warehouse) in `Permission` and `ROLE_PERMISSIONS`; ticket 07 adds `order.view`.
- Module `api/src/orders/cancel-order.ts`:
  - `cancelInTransaction(tx, orderId, Cancellation)` locks the order `FOR UPDATE` (the same lock as `recordPayment`), releases goods with `releaseStock`, sets `cancelled` + reason + `cancelledAt`, `reservedUntil = null`, records event `cancelled` (`data: { reason }`; actor `system` on expiry, `customer` with `customerId` when cancelled in the account, `staff`). Returns `CancelOutcome`: `cancelled | already_cancelled | not_pending | not_due`. Already cancelled changes nothing.
  - `Cancellation`: `{ reason: 'expired', overdueAt? } | { reason: 'customer', customerId? } | { reason: 'staff', staffId }`. With `overdueAt` it only cancels when `reservedUntil <= overdueAt`.
  - `cancelOrder(deps, orderId, cancellation)` = the transaction then `cancelPaymentLink` (an error is only logged, "Không hủy được link thanh toán", could not cancel the payment link). `assertCancellable(outcome)` throws 409 for `not_pending`. `expireOrder(deps, orderId, now)`, `expireOverdueOrders(deps, now)` (returns the number of orders cancelled). `CancelDeps = { prisma, payments, logger }`.
  - `OrderEventKind` gains `cancelled`.
- Jobs: `Jobs` also takes `payments`; it implements `OrderExpiryQueue.scheduleOrderExpiry(db, orderId, at)`, injected through `AppDeps.orderExpiry`. Checkout queues `expire-order` (`data: { orderId }`, `startAfter = reservedUntil`) inside the checkout transaction. The schedule `expire-overdue-orders` runs `* * * * *`.
- Routes:
  - `POST /api/orders/:code/cancel?token=…` (in `publicOrderRoutes`): returns `PublicOrder` 200, even when already cancelled; wrong token 404; paid 409. The event carries no `customerId`, since whoever holds the link is not necessarily the buyer.
  - `POST /api/account/orders/:code/cancel`: a separate router `accountOrderCancelRoutes(deps)` in `api/src/routes/account-order-cancel.ts`, mounted at `/account/orders` before `/account`, after `requireAuth(secret, 'customer')`. Ticket 11 has its own `account-orders.ts`, so the merger combines the two routers (or mounts both). Someone else's order or an unknown code is 404; returns `PublicOrder` 200.
  - `POST /api/admin/orders/:code/cancel` (`adminOrderRoutes(prisma, payments)`, `api/src/routes/admin-orders.ts`; `adminRoutes` also takes `payments`): `order.fulfill`, through `audited()` with action `order.cancel`, entity `order`, `before { status }`, `after { status, cancelReason }`; 204; unknown code 404; paid 409 with no audit written. Ticket 07 adds the list and detail to this file.
  - `POST /api/payments/simulator/expired` (simulated gateway only): `cancelOrder` with reason `expired` and no `overdueAt`; 204, unknown code 404, paid 409.
- `InMemoryPaymentGateway.failCancel`. `createTestApp` also returns `logger` so tests can call job functions directly.
- Web: `OrderView` gains props `cancellable`, `cancelling` and event `cancel` (button `data-testid="order-cancel"`, asking `confirm` first); an expired order notice (`order-expired`) with a "Quay lại giỏ hàng" (back to cart) button (`order-back-to-cart`) putting the order lines back in the cart (at the order-time prices; the cart page flags price/stock changes by itself) then opening `/gio-hang`, since the cart was emptied at checkout; an order cancelled for other reasons shows `order-cancelled`. The `/don-hang/[code]` page attaches the cancel button; ticket 11 attaches it to the account order page. Simulator page: the `simulate-expired` button calls the API then returns to `returnUrl`. Audit labels `order.cancel`, `order`. Smoke also checks the text "Giả lập hết hạn". The flow was not walked in a browser (ticket 14).
- No email on expiry or cancellation (the test checks the mailbox is empty).
- Tests: `api/test/order-cancel.test.ts` (14 tests); `payments.test.ts` builds the cancelled order through the token endpoint instead of prisma.
- Needs owner confirmation: the "Quay lại giỏ hàng" button of an expired order puts the order lines back into the cart (added to the existing cart).
