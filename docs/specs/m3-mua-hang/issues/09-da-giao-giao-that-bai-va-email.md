# 09: Delivered, delivery failed and delivery emails

**What to build:**
- Warehouse staff mark an order delivered (the order completes) or delivery failed (the order stays processing, awaiting M6).
- Customers get an email when the order is handed over to the carrier (with the carrier and tracking number) and when delivery fails.

**Blocked by:** 08 (Preparing and handover to the carrier)

**Status:** resolved

- [x] Two transitions, both needing `order.fulfill` and going through `audited()`; a wrong edge is 409:
  - `handed_over` → `delivered`: the order becomes `completed`;
  - `handed_over` → `failed`: the order stays `processing`.
- [x] Two emails, the copy a draft awaiting owner approval:
  - "handed over to the carrier": carrier, tracking number, lookup link. Queued in ticket 08's handover transaction;
  - "delivery failed": says the shop will get in touch.
- [x] The customer order page shows the tracking number, with the fulfillment status separate from the payment status
- [x] The admin order detail page has two buttons "Đã giao" (delivered) and "Giao thất bại" (delivery failed)
- [x] HTTP tests:
  - delivered: the order completes;
  - delivery failed: the order stays processing;
  - a wrong status edge is 409;
  - the handover email and the delivery failed email are each sent exactly once, with the main content

**Implementation decisions (2026-11-02):**
- No migration needed: `order_event.kind` is text; `order_status`, `fulfillment_status` already have `completed`, `delivered`, `failed`; ticket 08's `order_handover_check` still holds since the three handover columns stay.
- Routes (`admin-orders.ts`, need `order.fulfill`, go through `audited()`, return `AdminOrder` 200 through `loadAdminOrder`; unknown code 404):
  - `POST /api/admin/orders/:code/deliver`: `handed_over` → `delivered`, the order becomes `completed`. Audit `order.deliver` (`before { status: 'processing', fulfillmentStatus: 'handed_over' }`, `after { status: 'completed', fulfillmentStatus: 'delivered' }`), event `delivered`.
  - `POST /api/admin/orders/:code/delivery-failed`: `handed_over` → `failed`, the order stays `processing`. Audit `order.delivery_failed` (`before/after { fulfillmentStatus }`), event `delivery_failed`.
  - A wrong edge (not handed over, already delivered, already failed) is 409 through ticket 08's shared `lockForTransition` (locks `FOR UPDATE`, the order must be `processing` + `paid`). `failed` → `delivered` is also 409: handling failed deliveries (redelivery, return to stock, refund) is left to M6.
- `api/src/orders/fulfill-order.ts`: `deliverOrder(tx, orderId, staffId)`, `failDelivery(tx, emails, orderId, staffId)`; `handOverOrder(tx, mail, orderId, staffId, shipment)` gains the parameter `FulfillmentMail = { emails, siteUrl }`. `adminRoutes`, `adminOrderRoutes` also take `mail: FulfillmentMail` (`app.ts` passes `deps.emails`, `deps.siteUrl`).
- `OrderEventKind` gains `delivered`, `delivery_failed` (data `{}`, actor staff).
- Emails are queued with `emails.sendEmail(tx, …)` inside the action's transaction, so a rollback sends nothing:
  - "Đơn hàng #<code> đã được giao cho đơn vị vận chuyển" (order #<code> has been handed to the carrier): greets the recipient by name, carrier, tracking number, a lookup link with a new token (`issueOrderLookupUrl`).
  - "Giao hàng chưa thành công đơn hàng #<code>" (delivery of order #<code> was not successful): greets by name, carrier and tracking number, the sentence "Shop sẽ liên hệ với bạn qua số điện thoại hoặc email để sắp xếp lại việc giao hàng." (the shop will contact you by phone or email to rearrange delivery).
  - No email on delivery (the ticket does not ask for one).
  - **Needs owner confirmation** of both emails' copy (drafts).
- Web:
  - `AdminFulfillmentPanel`: when `handed_over` and `canFulfill`, buttons "Đã giao" (`admin-order-deliver`) and "Giao thất bại" (`admin-order-delivery-failed`), both asking `confirm`; a `failed` order shows a note that it awaits M6.
  - `OrderView` (customer order page, both by token and in the account): an `order-shipment` block (carrier, tracking number `order-tracking-number`, handover time) when there is a `shipment`; a `delivery-failed` notice when delivery failed. The three statuses (order, payment, fulfillment) were already separate.
  - Event labels `delivered`, `delivery_failed`; audit labels `order.deliver`, `order.delivery_failed`.
- Smoke unchanged: the customer order page does not SSR order data (the HTML only has the "Đang tải" frame). Not viewed in a browser (ticket 14).
- Tests: `api/test/order-delivery.test.ts` (7 tests): delivered completes the order (event and audit); delivery failed stays processing, email once; the handover email has the carrier, tracking number, a link that opens the order, exactly once; a second handover is 409 with no extra email; a wrong edge is 409; `failed` cannot go to `delivered`; permission `order.fulfill`.
