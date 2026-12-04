# 10: Reconciliation

**What to build:**
- The accountant sees the list of orders needing reconciliation (amount received, order amount, reason) and handles each item one of two ways: restore the order when eligible, or record it as handled outside the system.

**Blocked by:** 06 (Expiry and cancellation of unpaid orders), 07 (Orders in the admin)

**Status:** resolved

- [x] Add a new permission `payment.reconcile` (owner, accountant). The needs reconciliation list is readable with `order.view`
- [x] Restoring an order is only allowed when all three conditions hold:
  - the order is `cancelled`;
  - the total received exactly equals the total due;
  - enough goods can be reserved again (through the stock reservation function). Not enough stock is 409 by line.

  After restoring: the order becomes `paid` + `processing`, the payment received email is sent, the reconciliation item is closed.
- [x] "Handled outside the system": a required note (amount, bank transaction reference); closes the item, does not change the order status
- [x] Both actions go through `audited()` and record an order event
- [x] Web:
  - a "Cần đối soát" (needs reconciliation) menu entry, permission `order.view`;
  - action buttons shown only with `payment.reconcile`;
  - the order detail page has a reconciliation block.
- [x] HTTP tests:
  - restoring works when eligible;
  - restoring without enough stock is 409;
  - restoring with an amount mismatch is rejected;
  - closing an item without a note is 400;
  - without `payment.reconcile`, 403;
  - an audit is written

**Implementation decisions (2026-11-02):**
- New permission `payment.reconcile` in `Permission` (shared) and `ROLE_PERMISSIONS` (owner through `Permission.options`, accountant).
- Migration `20261102001000_reconciliation`: enum `reconciliation_resolution` (`restored | handled_externally`); columns `reconciliation_item.resolution`, `note`, `resolved_by_id` (FK `staff`), `resolved_at`. Check `reconciliation_item_resolution_check`: `status = resolved` if and only if `resolution`, `resolved_by_id`, `resolved_at` are present; `handled_externally` must have a non-empty `note`.
- Module `api/src/payments/reconciliation.ts`:
  - `restoreOrder(tx, { emails, siteUrl }, audit, itemId, staffId)`;
  - `resolveExternally(tx, audit, itemId, staffId, note)`.

  Both lock the order `FOR UPDATE` (the same lock as `recordPayment` and cancellation) then reread the item under the lock. A closed item is 409; an unknown or non-uuid id is 404.
- Restore:
  - the order must be `cancelled` (any `cancelReason`), otherwise 409;
  - the sum of all the order's transactions must exactly equal `total`, otherwise 409 with `details { received, total }`;
  - goods are reserved with ticket 03's `reserveStock`; a shortage is 409 `details: { lines: [{ variantId, sku }] }` and rolls back.

  Done: `processing` + `paid`, clearing `cancelReason`/`cancelledAt`/`reservedUntil`, fulfillment stays `not_prepared` (so the order joins the picking queue and reserves goods like a paid order). Event `restored` (actor staff, `data { received, reconciliationItemIds }`), audit `reconciliation.restore` (entity `order`, `before { status, paymentStatus, cancelReason }`, `after { status, paymentStatus, reconciliationItemIds }`).
- **Other items of the same order on restore:** total received matching the order total means every payment of the order counts toward the restore, so all of the order's `open` items are closed `restored` together (one audit, listing the ids). An order with an item already closed `handled_externally` cannot be restored (409), since that payment may have been refunded by hand so the total in the system is no longer right.
- Email: the email queueing in `recordPayment` was split into `queuePaymentReceivedEmail(tx, { emails, siteUrl }, order)` (`api/src/payments/record-payment.ts`, `order.lines` by `position`); normal payment and restore both call it, with the same copy.
- Handled outside the system: body `ResolveReconciliationRequest { note }` (trimmed, 1–2000 characters, missing or empty is 400 on field `note`). Closes the item, does not change the order. Event `reconciliation_resolved` (`data { reconciliationItemId, amount, note }`), audit `reconciliation.resolve` (entity `order`, `before/after { reconciliationItemId, status, note }`).
- `OrderEventKind` gains `restored`, `reconciliation_resolved`. Audits use entity `order` so they show in ticket 07's order history automatically.
- Route `adminReconciliationRoutes(prisma, storage, { emails, siteUrl })` in `api/src/routes/admin-reconciliation.ts`, mounted at `/api/admin/reconciliation`. `adminRoutes` takes a fourth parameter `ReconciliationDeps { emails, siteUrl }`.
  - `GET /` (`order.view`), query `ReconciliationQuery` (`status`: `open` by default, `resolved`, `all`; `PageQuery`), oldest first. Returns `ReconciliationPage` = `pageOf(ReconciliationListItem)`: the item's fields, `amount`, `receivedAt`, `reference`, `source`, `order { code, status, paymentStatus, total, received, recipientName }`.
  - `POST /:id/restore`, `POST /:id/resolve` (`payment.reconcile`), through `audited()`, return `AdminOrder` 200 (built with `loadAdminOrder`).
- Shared: `ReconciliationStatus`, `ReconciliationResolution`, `ReconciliationDetail` (`id, reason, status, resolution, note, resolvedBy, resolvedAt`) in `orders.ts`; `AdminPaymentTransaction.reconciliation` is now a `ReconciliationDetail`. `ReconciliationQuery`, `ReconciliationListItem`, `ReconciliationPage`, `ResolveReconciliationRequest` in `shared/src/reconciliation.ts`.
- Web:
  - The "Cần đối soát" menu entry (`/admin/reconciliation`, icon `HandCoins`, `order.view`) after "Đơn hàng" in the "Bán hàng" group.
  - The `/admin/reconciliation` page: status filter, a table (`reconciliation-row`) with the order, time received, reason, amount received, order received / due, order status, resolution; links to `/admin/orders/:code#doi-soat`. Actions are taken on the order detail page.
  - Component `AdminReconciliationPanel` (prop `order`, emits `update` with `AdminOrder`) placed after "Giao dịch thanh toán" in the left column, shown only when the order has a flagged payment (`admin-reconciliation`, `id="doi-soat"`). The "Khôi phục đơn" (restore order) button (`reconciliation-restore`, only when the order is cancelled, asking `confirm`) and the note field + "Đã xử lý ngoài hệ thống" (handled outside the system, `reconciliation-resolve`) show only with `payment.reconcile`.
  - Labels: `RECONCILIATION_RESOLUTION_LABELS`, events `restored`, `reconciliation_resolved`, audits `reconciliation.restore`, `reconciliation.resolve`.
- Smoke unchanged (admin SPA pages only). The page has not been viewed in a browser (ticket 14). The dashboard count of reconciliation items is ticket 15.
- Tests: `api/test/reconciliation.test.ts` (8 tests); `admin-orders.test.ts` updates the `reconciliation` shape.
- Needs owner confirmation:
  - sales and warehouse can also see the needs reconciliation list (per the spec, `order.view`);
  - restoring closes every open item of the order; an order that already has a "handled outside the system" item cannot be restored;
  - orders cancelled by the customer or by staff can be restored too, not only expired ones (per the spec).
