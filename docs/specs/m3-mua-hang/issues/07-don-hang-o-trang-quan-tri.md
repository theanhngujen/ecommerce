# 07: Orders in the admin

**What to build:**
- Staff see the order list, filter by the three statuses, search by order code, phone number or email.
- Order detail has the action history (who did what, when), invoice details and payment transactions. The pick slip can be printed.
- Staff cancel unpaid orders from the detail page.

**Blocked by:** 06 (Expiry and cancellation of unpaid orders)

**Status:** resolved

- [x] Add two new permissions to shared and the role seed:
  - `order.view`: owner, sales, warehouse, accountant;
  - `order.fulfill`: owner, warehouse.
- [x] Order list API:
  - filter by order, payment and fulfillment status;
  - search by order code, phone number, email;
  - paging with `PageQuery`;
  - by default shows fully paid orders awaiting picking, oldest first.
- [x] Order detail API returns: order lines, delivery details, invoice details, payment transactions, and the action history (order events merged with audit by time, actors with names)
- [x] Web:
  - an "Đơn hàng" (orders) menu entry in `ADMIN_MENU_GROUPS`, permission `order.view`;
  - list page and detail page;
  - a button to cancel unpaid orders, shown only with `order.fulfill`;
  - a pick slip printed with CSS print: SKU, product name, attributes, quantity, delivery address, order code.
- [x] HTTP tests:
  - without `order.view`, 403;
  - filtering and searching give the right results;
  - detail has history with all three actor kinds: customer, system, staff;
  - invoice details show in the detail

**Note:** this ticket depends on 06, not just 05, because the staff cancel button uses ticket 06's cancellation function, and the action history needs the cancellation and expiry events.

**Implementation decisions (2026-11-02):**
- Permissions: new `order.view` in `Permission` (shared) and `ROLE_PERMISSIONS` (`api/src/auth/permissions.ts`) for owner, sales, warehouse, accountant. `order.fulfill` exists since ticket 06. There is no roles table in the DB, so "seed" is the map in code.
- **Deviation from the ticket:** the "without `order.view`, 403" test cannot be written over HTTP since every role has `order.view`. Replaced by a `/me` test for each role (sales, accountant only `order.view`; warehouse also `order.fulfill`). `requirePermission('order.view')` is still on both GET routes; the generic 403 is already tested in `staff-management.test.ts`.
- No migration needed.
- `GET /api/admin/orders` (`order.view`), query `AdminOrderQuery` (`shared/src/orders.ts`):
  - `status`, `paymentStatus`, `fulfillmentStatus`: one enum value or `all`; default `processing` / `paid` / `not_prepared` (the picking queue).
  - `q`: exact order code match, a phone number containing the typed string (spaces, dots, dashes removed; `+84`/`84` becomes `0`), or an email containing the string (lowercase). Status filters still apply while searching, so the web has an "Mọi đơn" (all orders) button.
  - `sort`: `oldest` (default) or `newest`, by `code`.
  - `page`, `pageSize` from `PageQuery`. Returns `AdminOrderPage` = `pageOf(AdminOrderSummary)` (`AccountOrderSummary` plus `recipientName`, `phone`, `email`, `provinceName`).
- `GET /api/admin/orders/:code` (`order.view`) returns `AdminOrder` = `PublicOrder` + `customerId`, `payments: AdminPaymentTransaction[]` (`id`, `amount`, `reference`, `paidAt`, `source`, `reconciliation: { reason, status } | null`; the raw `payload` is not returned), `history: OrderHistoryEntry[]`. Unknown code 404.
  - Built by `loadAdminOrder(db, storage, code)` in `api/src/orders/admin-order.ts`. **Tickets 08, 09:** fulfillment transition routes return `AdminOrder` through this function (200) so the page replaces the order shown. Ticket 10 adds detailed reconciliation fields to `AdminOrder` here if needed.
  - `OrderHistoryEntry` = `{ source: 'event' | 'audit', action, actor, data, at }`, oldest first. `event`: `action` is an `OrderEventKind`, `data` is `order_event.data`. `audit`: `audit_log` records with `entity_type = 'order'` and `entity_id = order.id`, `action` such as `order.cancel`, `data = { before, after }`. When both sources share a time (same transaction) the event comes first. Tickets 08, 09 writing audits with `entityType: 'order'`, `entityId: order.id` show up here automatically.
  - `OrderHistoryActor`: `{ type: 'staff', id, name, email }`, `{ type: 'customer', id, email }` (both `null` when the customer used the lookup link), `{ type: 'system' }`. Customers have no name in the DB so they are shown by account email.
  - A staff cancellation shows two rows: the `cancelled` event (actor staff) and the `order.cancel` audit. Both kept since the ticket asks for a merge, not yet deduplicated.
- `adminOrderRoutes(prisma, storage, payments)` (adding `storage`).
- New in shared: `AdminOrderQuery`, `AdminOrderSummary`, `AdminOrderPage`, `PaymentSource`, `ReconciliationReason`, `AdminPaymentTransaction`, `OrderHistoryActor`, `OrderHistoryEntry`, `AdminOrder`.
- Web:
  - The "Đơn hàng" menu entry (`/admin/orders`, icon `ShoppingBag`, permission `order.view`) heads the "Bán hàng" (sales) group.
  - `/admin/orders`: search box, three status filters (with "Tất cả", all), ordering; buttons "Hàng chờ soạn" (picking queue) and "Mọi đơn" (every status, newest first). Rows `data-testid="admin-order-row"`.
  - `/admin/orders/[code]`: layout `admin-two-col`. Left column: order lines + amounts, "Giao dịch thanh toán" (payment transactions, `admin-order-payment`), "Lịch sử thao tác" (action history, `admin-order-history`). Right column: "Trạng thái" (status, `admin-order-status`), "Nhận hàng" (delivery), "Xuất hóa đơn công ty" (company invoice, `admin-order-invoice`), "Chính sách lúc đặt" (policies at order time). The "Hủy đơn" (cancel order) button (`admin-order-cancel`) shows only when `session.can('order.fulfill')` and the order is `pending_payment`, asks `confirm`, then reloads the order (even on error).
  - **How tickets 08, 09, 10 add UI:** add an `admin-panel` (preferably its own component taking prop `order: AdminOrder` and emitting the new order) at the top of the right column for fulfillment (08, 09), or after "Giao dịch thanh toán" in the left column for reconciliation (10). The page has `setOrder(value)` (parsing `AdminOrder`) to take the response of action routes, and `load()` for when a route returns 204. Check permission with the existing `canFulfill`.
  - Pick slip: an `admin-print-only` section (`data-testid="pick-slip"`) at the end of the detail page, a "In phiếu soạn hàng" (print pick slip) button calling `window.print()`. It has the order code, order date, recipient, phone number, address, note, a table of SKU / product / attributes / qty / "Đã soạn" (picked) box, total item count. No prices printed. Shared print CSS in `admin.css`: `.admin-print-only` (shown only when printing) and `.admin-no-print`; printing hides the sidebar and topbar.
  - New labels in `web/app/utils/orderLabels.ts`: `CANCEL_REASON_LABELS`, `orderEventLabel` (tickets 08, 09 add new event kinds to `ORDER_EVENT_LABELS`), `PAYMENT_SOURCE_LABELS`, `RECONCILIATION_REASON_LABELS`.
- Smoke unchanged: only admin pages (SPA) were added. The two pages have not been viewed in a browser nor test-printed (ticket 14).
- Tests: `api/test/admin-orders.test.ts` (6 tests). `staff-management.test.ts` updates the warehouse permissions.
- Needs owner confirmation: sales and accountant can see every order, including customer phone numbers, emails and addresses (per the ticket); the pick slip prints no prices.

**Fixes after the whole-branch code review (see `implement-spec/review-fixes.md`):**
- Order history (`history`) now holds only order events, one row per action, still with the staff member's name; `OrderHistoryEntry` drops the `source` field. Before/after changes of staff actions are seen in the Audit log. Reason: every staff action on an order writes both an event and an audit, so merging duplicated rows.
- `POST /api/admin/orders/:code/cancel` returns `AdminOrder` 200 instead of 204, even for an order already cancelled (nothing written, the link not cancelled again). Repeated fulfillment transitions are still 409.
- Transition functions in `fulfill-order.ts` return the audit record (`FulfillmentAudit`), the four routes share a `transition` helper. `orderNotFound`, `parseOrderCode` live in `orders/orders.ts`; `routes/payments.ts` keeps its own `notFound` since that route will be replaced when the gateway changes.
