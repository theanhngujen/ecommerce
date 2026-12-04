# 01: Manual refunds, resolving reconciliation with a refund

**What to build:**
- The refund model used across the milestone (ADR 0014), through its first entry point: the accountant resolves a Needs reconciliation item by refunding that amount, then records the manual bank transfer.
- Admin order detail shows the received, refunded and refunding amounts and the list of refunds.
- Customers get an email when a refund is complete.

**Blocked by:** none

**Status:** resolved

- [x] Migration for the `refund` table per the spec:
  - columns: amount, `origin`, `status`, `method`, original transaction, bank reference, transfer date, note, gateway payload, creator/executor/settler, timestamps;
  - DB checks: `method` ↔ not `pending`; `payment_transaction_id` ↔ `vnpay`; `completed_at` ↔ `succeeded`/`failed`;
  - `reconciliation_resolution` gains `refunded`.
- [x] New permissions `payment.refund` (owner, accountant) and `order.cancel_paid` (owner, sales) in the permission registry. `order.cancel_paid` is declared here so the menu and shared schemas are complete in one go; ticket 02 is the first to use it.
- [x] A function computing the **refundable amount**: the order's transaction total − the total of non-`failed` refunds. Checked under the order's `FOR UPDATE` lock everywhere a refund is created.
- [x] `POST /api/admin/reconciliation/:id/refund` (`payment.reconcile`): creates a `pending` refund (`origin = reconciliation`) for the item's amount, closes the item with `refunded`. A closed item gives 409; exceeding the refundable amount gives 409. Audit `reconciliation.refund`.
- [x] `POST /api/admin/refunds/:id/manual` (`payment.refund`): `pending` → `succeeded`, with `bankReference`, `transferredOn`, an optional note. Audit `refund.execute_manual`.
- [x] `POST /api/admin/refunds/:id/settle` (`payment.refund`): `processing` → `succeeded` or `failed`, note required. Audit `refund.settle`.
- [x] `POST /api/admin/refunds/:id/retry` (`payment.refund`): from `failed`, creates a new `pending` refund (`origin = retry`), amount ≤ the failed one and ≤ the refundable amount. Audit `refund.retry`.
- [x] The "Đã hoàn tiền" (refunded) email (order number, amount, date), sent when a refund moves to `succeeded`. Provisional content.
- [x] Admin order detail returns `received`, `refunded`, `refunding` and the list of refunds. The order list has the filter `refund=open`.
- [x] Admin web:
  - a "Hoàn tiền" (refund) button on the reconciliation page;
  - a "Hoàn tiền" block on order detail, with the buttons "Ghi chuyển khoản" (record bank transfer), "Đánh dấu đã hoàn/thất bại" (mark refunded/failed), "Tạo lại" (recreate) by permission;
  - a "Hoàn tiền chưa xong" (refund not complete) filter on the order list.
- [x] HTTP tests:
  - resolving reconciliation with a refund: the right amount, the item closed, a closed item gives 409;
  - manual `pending` → `succeeded`, with an email;
  - settling `processing` (state built with prisma);
  - recreating from `failed`, exceeding the limit gives 400/409;
  - two concurrent requests never push the total above received;
  - sales and warehouse get 403;
  - audit has before and after.

Spec: "Refunds (ADR 0014)", "Reconciliation", "Permissions", "Admin API", "Email", "Web" sections.

**Implementation decisions (2026-11-17):**
- Migration `20261117000400_refunds`:
  - adds enums `refund_origin`, `refund_status`, `refund_method`, the `refund` table, and the value `reconciliation_resolution.refunded`;
  - check `refund_origin_check`: `reconciliation` ↔ has a reconciliation item; `retry` ↔ has an original refund;
  - check `refund_status_check`:
    - `pending` ↔ no `method`, executor or execution time yet;
    - `succeeded`/`failed` ↔ has `completed_at`;
    - `vnpay` ↔ has an original transaction;
    - `manual` ↔ has a bank reference and transfer date, and only at `succeeded`;
    - a settler only at `succeeded`/`failed`;
  - `retry_of_id` is unique, so each failed refund can be recreated only once;
  - the reconciliation item check compares `resolution::text` (a new enum value cannot be used in the same transaction): `refunded` also requires a closer.
- `api/src/payments/refunds.ts`:
  - `refundTotals`: received, refunded, refunding, still refundable. Queries run sequentially since a transaction has only one connection;
  - `createRefund`: called with the order already locked; exceeding the refundable amount gives 409 with `details.refundable`;
  - `executeManualRefund`, `settleRefund`, `retryRefund`: lock the order and reread the refund under the lock; an unknown id gives 404, a wrong state 409.

  Tickets 02 and 06 reuse `createRefund` and `lockOrderForRefund`.
- A refund's note is a single field. Notes at execution or settlement are appended as new lines, never overwritten.
- Error levels for amounts:
  - exceeding the refundable amount, or a recreation exceeding the failed refund: **409** (state-dependent);
  - an amount ≤ 0 when recreating: 400 (schema).

  The spec says "400" for an excessive refund amount when cancelling an order. Ticket 02 will check at the route layer before calling `createRefund` if it wants to keep 400.
- Restoring an order from reconciliation is blocked (409) when the order has a non-failed refund.
- New order events: `refund_created`, `refund_succeeded`, `refund_failed`. Resolving reconciliation with a refund records `reconciliation_resolved` with `resolution: refunded`.
- Audit actions: `reconciliation.refund`, `refund.execute_manual`, `refund.settle`, `refund.retry`.
- `AdminOrder` gains `received`, `refunded`, `refunding`, `refundable` and `refunds` (`AdminRefund`: creator, executor, settler, `retriedById`). `PublicOrder` is unchanged; ticket 02 does the customer-facing part.
- The "Đã hoàn tiền" email:
  - content: amount, date (transfer date for manual, settlement time for the gateway), lookup link with a fresh token;
  - no bank reference;
  - a draft awaiting the business owner's approval.
- Permissions:
  - sales gain `order.cancel_paid`; no endpoint uses it yet, ticket 02 will;
  - accountant gains `payment.refund`;
  - `admin-orders.test.ts` updates sales' list of `order.*` permissions.
- Web:
  - `AdminRefundPanel` in the left column of order detail, below the reconciliation block; shown only when the order has refunds. Recording a bank transfer defaults to today's date in Vietnam time;
  - `AdminReconciliationPanel` has a "Hoàn tiền" button;
  - the order list has a "Hoàn tiền chưa xong" checkbox, or opens directly with `?refund=open`.
- Test `api/test/refunds.test.ts` (9 tests): the `processing` state is built with prisma, since only ticket 06 calls the gateway.
- The UI has not been tried in a browser; E2E is in ticket 07.
