# 08: Preparing and handover to the carrier

**What to build:**
- Warehouse staff mark an order as preparing, then record the handover to the carrier with the carrier and tracking number.
- Goods leave stock at handover (ADR 0007): both stock and the reserved quantity decrease, and the stock ledger records a sale issue line referencing the order.

**Blocked by:** 07 (Orders in the admin)

**Status:** resolved

- [x] The stock ledger gets a new kind `sale` and an `order_id` column, with a check: `sale` lines must have an order. The Stock ledger page shows the kind "Xuất bán" (sale issue) with a link to the order
- [x] Two transitions `not_prepared` → `preparing` and `preparing` → `handed_over`:
  - need `order.fulfill`, go through `audited()`;
  - only possible when payment is `paid`;
  - a wrong status edge is 409.
- [x] Handover requires `carrier` and `trackingNumber`. In one transaction:
  1. lock the variants in id order;
  2. decrease `on_hand` and `reserved`;
  3. write one `sale` ledger line per order line.
- [x] The order detail page has a prepare button and a handover form
- [x] HTTP tests:
  - prepare then hand over: `on_hand` and `reserved` both decrease, the ledger has a `sale` line referencing the order;
  - handover without a tracking number is 400 by field;
  - a wrong status edge is 409;
  - an unpaid order cannot be prepared;
  - without `order.fulfill`, 403;
  - each action writes an audit

**Implementation decisions (2026-11-02):**
- Migration `20261102000800_order_handover`:
  - `stock_movement_kind` gains `sale`; column `stock_movement.order_id` (FK `order`, indexed), check `stock_movement_order_check`: `(kind = 'sale') = (order_id IS NOT NULL)` (compared through `kind::text` since a new enum value cannot be used in the same migration transaction).
  - Columns `order.carrier`, `order.tracking_number`, `order.handed_over_at`; check `order_handover_check`: all three present if and only if `fulfillment_status` is `handed_over`, `delivered` or `failed`. Ticket 09 only changes `fulfillment_status` to `delivered`/`failed`, leaving the three columns. Building a handed-over order with prisma must set all three.
- Stock module: `StockChange` gains `orderId` (for `sale` lines) and `releaseReserved` (reserved quantity released at the same time). `changeStock` checks "stock not below the reserved quantity" against the reserved quantity left after releasing, and updates `on_hand` and `reserved` in one statement. Still one locking path `lockVariants` (ADR 0007); `reserveStock`/`releaseStock` unchanged.
- Module `api/src/orders/fulfill-order.ts`: `prepareOrder(tx, orderId, staffId)` and `handOverOrder(tx, orderId, staffId, HandoverRequest)`, called inside the `audited()` transaction. Both lock the order `FOR UPDATE` (the same lock as cancellation and payment recording); an order that is not `processing` + `paid` (unpaid, cancelled) is 409 "Đơn chưa thanh toán đủ…" (the order is not fully paid…); a wrong fulfillment status is 409. Handover: `changeStock` for each order line with `quantity: -q, releaseReserved: q, kind: 'sale', orderId`, then sets `handed_over` + the three columns and records the event.
  - **Ticket 09:** the place to queue the "handed over to the carrier" email is the end of `handOverOrder` (marked with a comment), in the same transaction; the function needs an extra email queue parameter.
- `OrderEventKind` gains `preparing` (data `{}`) and `handed_over` (data `{ carrier, trackingNumber }`), actor staff. Audits `order.prepare` (`before/after { fulfillmentStatus }`) and `order.hand_over` (`after` adding `carrier`, `trackingNumber`), entity `order`, so they show in the action history automatically.
- Routes (`admin-orders.ts`, both need `order.fulfill`, return `AdminOrder` 200 through `loadAdminOrder`; unknown code 404):
  - `POST /api/admin/orders/:code/prepare`;
  - `POST /api/admin/orders/:code/hand-over` body `HandoverRequest { carrier, trackingNumber }` (trimmed, 1–100 characters), missing is 400 by field.
  - Helper `findOrder(code)` in the router; the cancel route reuses it.
- Shared: `HandoverRequest`; `PublicOrder.shipment: { carrier, trackingNumber, handedOverAt } | null` (so `AdminOrder` has it too; the customer page does not show it yet, ticket 09 shows the tracking number); `StockMovementKind` gains `sale`; `StockMovement.orderCode` (null except on `sale` lines).
- Web: component `AdminFulfillmentPanel` (`web/app/components/AdminFulfillmentPanel.vue`, props `order`, `canFulfill`; emits `update` with the response, `reload` on errors not tied to a field) at the top of the right column of the order detail page (`admin-order-fulfillment`), shown when the order is `processing` + `paid` or already has a `shipment`. A "Bắt đầu chuẩn bị" (start preparing) button (`admin-order-prepare`), the handover form (`admin-order-handover`), handover details (`admin-order-shipment`). Ticket 09 adds "Đã giao"/"Giao thất bại" (delivered / delivery failed) buttons to this panel. Event labels `preparing`, `handed_over` in `ORDER_EVENT_LABELS`; the history shows the carrier + tracking number of the handover event; audit labels `order.prepare`, `order.hand_over`. Stock ledger: label "Xuất bán" and a link "đơn #code".
- Smoke unchanged (admin SPA pages only). The panel has not been viewed in a browser (ticket 14).
- Tests: `api/test/order-fulfillment.test.ts` (7 tests), including a stock count lowering stock to 0 after handover (the order no longer reserves goods).
- No decisions needing owner confirmation.
