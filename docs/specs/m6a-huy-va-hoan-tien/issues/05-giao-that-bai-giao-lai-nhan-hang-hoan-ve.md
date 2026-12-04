# 05: Failed delivery: redelivery, return to stock, redelivery from the warehouse

**What to build:**
- Orders with failed delivery no longer hang. Warehouse staff can record one redelivery with a new tracking number, or record the goods coming back per line (back into stock, or damaged/lost).
- After the goods have come back:
  - sales staff cancel the order and propose a refund, with the reason "delivery failed";
  - or the warehouse redelivers from the warehouse, the system holding goods for the order again.

**Blocked by:** 02

**Status:** resolved

- [x] Migration:
  - `fulfillment_status` gains `returned`;
  - `stock_movement_kind` gains `return`;
  - the check `stock_movement_order_check` becomes `kind IN ('sale', 'return')` ↔ has `order_id`;
  - `order_handover_check` treats `returned` as not handed over;
  - `order_line` gains `returned_quantity`, `written_off_quantity` (default 0, sum ≤ quantity).
- [x] **Redeliver** `POST /api/admin/orders/:code/redeliver` (`order.fulfill`): `failed` → `handed_over` with a carrier, a new tracking number and a new `handed_over_at`. No stock change. The order event keeps the old number. Audit `order.redeliver`.
- [x] **Return to stock** `POST /api/admin/orders/:code/return-to-stock` (`order.fulfill`):
  - for each line: quantity back into stock + quantity damaged/lost = quantity, otherwise 400;
  - the quantity back into stock goes through `changeStock` with kind `return` pointing to the order; damaged/lost is not recorded in the ledger;
  - clears the carrier, tracking number, `handed_over_at` (kept in the order event);
  - `failed` → `returned`. Audit `order.return_to_stock`.
- [x] **Redeliver from the warehouse** `POST /api/admin/orders/:code/restock-redeliver` (`order.fulfill`): `returned` → `not_prepared`, holding goods again with `reserveStock` for every line, 409 when short. Applies to pre-orders too. Audit `order.restock_redeliver`.
- [x] Cancelling orders that have received money (ticket 02) allows `returned` and releases no goods in this state. `failed` still gives 409.
- [x] The stock ledger and stock page show the new movement kind "Hàng hoàn về" (return), linking to the order.
- [x] Admin web: `AdminFulfillmentPanel` at `failed` has "Giao lại" (redeliver: carrier and tracking number form) and "Nhận hàng hoàn về" (return to stock: per-line form); at `returned` it has "Giao lại từ kho" (redeliver from the warehouse). Drop the "chờ M6" (waiting for M6) note.
- [x] HTTP tests:
  - redelivery changes the tracking number, not stock, a wrong edge gives 409;
  - return to stock records `return` for the right quantity, damaged/lost is not in the ledger, a wrong sum gives 400;
  - redelivery from the warehouse holds goods or gives 409 when short;
  - cancelling at `failed` gives 409, at `returned` it works and stock is unchanged;
  - missing `order.fulfill` gives 403.

Spec: "Failed delivery" section.

**Implementation decisions (2026-11-17):**
- Migration `20261117000600_failed_delivery`:
  - adds `fulfillment_status.returned` and `stock_movement_kind.return`;
  - changes `stock_movement_order_check` to `kind IN ('sale', 'return')` ↔ has `order_id`, comparing through `::text` since a new enum value cannot be used in the same transaction;
  - `order_line` gains `returned_quantity`, `written_off_quantity` (≥ 0, sum ≤ quantity).
- `order_handover_check` **needs no change**, unlike what the ticket says: `returned` was never in the handed-over group, so the check already requires the three shipping fields to be empty, which matches return to stock clearing them.
- The two quantities on the order line are the result of the **latest return to stock**. Redelivery from the warehouse resets both to 0, so an order that fails delivery a second time still satisfies the sum ≤ quantity check. The full history lives in the `returned_to_stock` order events and the stock ledger.
- `api/src/orders/fulfill-order.ts` gains three functions, all through `lockForTransition`:
  - `redeliverOrder` (`failed` → `handed_over`). The `redelivered` event has `previous` holding the old number;
  - `returnToStock` (`failed` → `returned`):
    - the request is by `variantId`, every order line exactly once;
    - a wrong sum, an unknown line or a missing line gives 400 tied to `lines.i`;
    - the quantity back into stock goes through `changeStock` with kind `return`;
    - clears the carrier, tracking number and handover time;
  - `restockForRedelivery` (`returned` → `not_prepared`): `reserveStock` for every line, 409 with `details.skus` when short.
- New order events: `redelivered`, `returned_to_stock`, `restocked_for_redelivery`. Audit: `order.redeliver`, `order.return_to_stock`, `order.restock_redeliver`.
- `cancelPaidOrder` allows cancelling at `returned`; at `failed` it still gives 409, with a message saying the goods must be received back first.
- `OrderLineView` gains `returnedQuantity`, `writtenOffQuantity`. Customers do not see these two numbers in the UI.
- Web:
  - `AdminFulfillmentPanel`:
    - at `failed`: the "Giao lại" form and the "Nhận hàng hoàn về" form (each line has a back-into-stock field and a damaged/lost field, defaulting to the whole line back into stock, the button locked when the sum is wrong);
    - at `returned`: shows each line's result and the "Giao lại từ kho" button;
    - drops the "chờ M6" note;
  - the "Hủy đơn" button for orders that have received money is also open at `returned`;
  - labels for the fulfillment status `returned`, the movement kind "Hàng hoàn về" and the new events. The stock ledger already links to the order through `orderCode` for every movement kind;
  - the customer's `OrderView` has a sentence saying the goods went back to the shop when the order is `returned`.
- Test `api/test/order-failed-delivery.test.ts` (7 tests).
- The UI has not been tried in a browser; E2E is in ticket 07.
