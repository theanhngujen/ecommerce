# 02: Cancelling paid in-stock orders

**What to build:**
- Sales staff cancel a paid in-stock order not yet handed over to the carrier, choosing a reason and proposing a refund amount (everything by default, lowering requires a reason). Held goods are released, the voucher redemption is freed, the customer gets an email.
- The customer's order page shows the cancellation reason and the refunds.

**Blocked by:** 01

**Status:** resolved

- [x] Migration: `order` gains `cancel_cause` (enum `changed_mind`, `remainder_overdue`, `supply_failed`, `delivery_failed`, `other`) and `cancel_note`. Check: both columns are present if and only if the order was `cancelled` after receiving money. Old orders satisfy the check.
- [x] A function in the order module cancelling orders that have received money, reusing `lockForTransition`, running in `audited()` (`order.cancel_paid`):
  - checks the allowed states per the spec, otherwise 409;
  - checks the refund amount: within [0, refundable amount]; below the default requires `note`; `supply_failed` must refund in full;
  - releases goods with `releaseStock`;
  - sets `cancelled` + `cancel_reason = staff` + `cancel_cause`/`cancel_note`;
  - adds an order event;
  - creates a `pending` refund (`origin = cancellation`) when the refund amount > 0;
  - queues the email.

  Write the function so that ticket 03 only needs to add the pre-order release branch.
- [x] `POST /api/admin/orders/:code/cancel-paid` (`order.cancel_paid`), body `{ cause, refundAmount, note? }`. Shared schemas for the request and the cause.
- [x] The "Đơn đã hủy" (order cancelled) email: order number, the reason as phrased for customers, the amount to be refunded (or no refund), an invitation to get in touch. Provisional content.
- [x] `PublicOrder` (token and account) gains the cancellation reason as phrased for customers, `received`, and the refunds (amount, refunding/refunded, date). No internal notes, bank references or staff names exposed.
- [x] Web:
  - admin: a "Hủy đơn" (cancel order) button for orders that have received money, with `order.cancel_paid`, opening a dialog (reason, amount received, a refund amount field defaulting to everything, a note required when lowered, confirmation);
  - customers: `OrderView` shows the cancellation reason and a "Hoàn tiền" (refunds) block.
- [x] HTTP tests:
  - cancellable at `not_prepared` and `preparing`; at `handed_over`, `delivered`, `failed` 409; an unpaid order gives 409 (use the old endpoint);
  - held stock drops correctly;
  - the voucher redemption is freed;
  - an excessive refund amount gives 400; lowering without a note gives 400; a refund amount of 0 creates no refund;
  - sales can cancel, warehouse and accountant get 403;
  - two concurrent requests give exactly one success;
  - the email is queued;
  - the customer page exposes no internal fields.

Spec: "Cancelling orders that have received money", "Email", "Web" sections.

**Implementation decisions (2026-11-17):**
- Migration `20261117000500_order_cancel_cause` adds the enum `order_cancel_cause`, the columns `cancel_cause`, `cancel_note`, and the check `order_cancel_cause_check`:
  - a cause is present if and only if the order is `cancelled` with a payment status other than `unpaid`. Cancelling does not change the payment status (ADR 0014), so "has received money" means a payment status other than `unpaid`;
  - with a cause, `cancel_reason = staff`;
  - a note requires a cause.
- `api/src/orders/cancel-paid-order.ts`, function `cancelPaidOrder`:
  - locks the order `FOR UPDATE` then checks the state. A wrong state gives 409, so of two concurrent requests only one succeeds;
  - does not use `lockForTransition`: that function requires exactly one fulfillment status and full payment, while here two fulfillment statuses and `deposit_paid` are needed;
  - checks the refund amount with `invalidField` (400 tied to the field `refundAmount` or `note`), keeping the spec's error level. `createRefund` still rechecks under the lock;
  - pre-orders return 409 ("Chưa hủy được đơn đặt trước", pre-orders cannot be cancelled yet) until ticket 03.
- The release part of `cancelInTransaction` was extracted into `releaseOrderReservations`, shared by both cancellation paths.
- The order event `cancelled` also carries `cause` and `refundAmount`. The `order.cancel_paid` audit records `before` (the three statuses) and `after` (cause, note, refund amount, `refundId`).
- The "Đơn hàng #… đã bị hủy" (order #… cancelled) email:
  - the reason as phrased for customers;
  - the amount to be refunded, or the sentence "không được hoàn tiền theo chính sách đã áp dụng cho đơn" (no refund under the policy applied to the order);
  - the lookup link;
  - a draft awaiting the business owner's approval.
- `PublicOrder` gains `cancelCause`, `received`, `refunds` (`PublicRefund`: amount, `refunding`/`refunded`, created date, completed date). Failed refunds are not shown to customers.
- `AdminOrder` gains `cancelNote`. `received` moved up to `PublicOrder`. The admin `refunds` replaces the customer one.
- `ORDER_VIEW_INCLUDE` also loads transaction amounts and refunds.
- Web:
  - `AdminCancelPaidForm` opens from the "Hủy đơn" button at the top of the detail page, only for in-stock orders at `not_prepared`/`preparing` and users with `order.cancel_paid`. Choosing "Không nhập được hàng" (supply failed) locks the refund amount field at the full amount;
  - the Status block shows the cancellation cause and note; the action history shows the cause and refund amount;
  - the customer's `OrderView` has a cancellation reason sentence and a "Hoàn tiền" block (`order-refunds`).
- Test `api/test/order-cancel-paid.test.ts` (9 tests).
- The UI has not been tried in a browser; E2E is in ticket 07.
