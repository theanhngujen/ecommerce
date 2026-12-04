# 04: Returns and the return window

**What to build:**
- Customers who have received their goods send a request to return some or all of them, with a reason and images.
- Staff accept or reject. The warehouse receives the goods: back into stock or written off as damaged. Staff propose a refund; the accountant refunds as in M6a.
- Staff see how many days a request is past the product type's return window. The business owner sets that number of days.

**Blocked by:** 01

**Status:** resolved

- [x] Migration:
  - the `support_request_line` table;
  - decision columns (accepted/rejected, by whom, when) and goods received time on `support_request`;
  - the `return_window` table;
  - `stock_movement.support_request_id`;
  - `refund_origin` gains `return` along with `refund.support_request_id`, changing `refund_origin_check` (compared as text).
- [x] Return window:
  - `GET`/`PUT /api/admin/return-windows` (`content.edit`, audited);
  - when a return or exchange request is sent, capture the number of days (the smallest among the lines' product types), the delivery date (the `delivered` event) and the days overdue.
- [x] Creating a `return` request:
  - the order is `completed`;
  - lines with quantity ≥ 1 and a reason;
  - under the order lock: the total of non-rejected return/exchange requests on each line never exceeds the line's quantity minus what earlier returns have already received. Exceeding gives 409.
- [x] Accept/reject (`support.handle`): with a message to the customer, sending an email. Rejection makes the request `rejected`.
- [x] Receiving goods (`order.fulfill`), one function shared with exchanges in ticket 05:
  - per line: back into stock + written off as damaged = the requested quantity;
  - the variant actually received is the variant the customer currently holds for the line;
  - the quantity back into stock goes through `changeStock` with kind `return`, pointing to the order and the request.
- [x] Propose a refund (`support.handle`):
  - by default Σ(price × quantity returned − the line's discount × quantity returned / line quantity, rounded down to the dong), excluding the shipping fee;
  - lower requires a note;
  - `createRefund` with `origin = return`. A refund of 0 creates no refund;
  - the request becomes `resolved`.

  The order stays `completed`, the voucher redemption unchanged.
- [x] Web:
  - customers: a return form (choose line, quantity, reason), status and refund on the request page;
  - admin: a return block (overdue warning, accept/reject, a per-line receive form, a refund proposal form), a "Hạn đổi trả" (return windows) page.
- [x] Tests:
  - cannot be sent when the order has not been delivered or the quantity is exceeded (including two concurrent requests);
  - the return window is captured correctly;
  - receiving records `return` on the right variant, order and request;
  - the default refund subtracts the discount, excludes the shipping fee, `origin = return`;
  - the order stays `completed`, the voucher redemption unchanged;
  - permissions per step (sales cannot receive goods; warehouse cannot propose refunds).

Spec: "Model", "Rules" (return, return window) sections.

**Implementation decisions (2026-11-17):**
- Migration `20261117000900_support_returns`:
  - enums `support_return_reason`, `support_decision`; `refund_origin.return`;
  - the `support_request_line` table (order line, quantity, reason, quantity back into stock, quantity damaged, the stock variant actually received; one row per order line per request);
  - the `return_window` table (product type → 0–365 days);
  - decision, goods received and return window columns on `support_request`, with `support_request_decision_check` (goods received only after acceptance);
  - `stock_movement.support_request_id` (only with `sale`/`return`) and `refund.support_request_id`;
  - `refund_origin_check` adds `return` ↔ has a request, compared as text.
- The return logic lives in `api/src/support/returns.ts`, separate from `support.ts`. The two modules import each other, but only use functions at run time, so load order is not a problem.
- A line's **returnable quantity** (`returnableQuantities`, under the order lock) = the line's quantity − the total quantity of non-rejected return/exchange requests. Requests closed (`resolved`) without goods received do not count, so a request closed by mistake does not lock the quantity forever. Ticket 05 will adjust this function for exchanged goods.
- Creating a `return` request:
  - the order is `completed` + `delivered`;
  - the customer chooses lines by `variantId` (one line per variant per order);
  - a product not in the order gives 400; exceeding the returnable quantity gives 409.
- `CreateSupportRequest` and `AdminCreateSupportRequest` become unions by `kind`: `other`, `cancel`, `return` (with `lines`). Staff can create return requests on behalf too.
- The return window captured at submission:
  - the smallest number of days among the lines' product types; unconfigured types are skipped, with none configured it is `null`;
  - the delivery time comes from the latest `delivered` order event;
  - days overdue = max(0, days since delivery (rounded down) − window).
- Accept/reject (`/decide`, `support.handle`):
  - a message to the customer is required;
  - acceptance sets `in_progress` and sends the "accepted" email with the message; rejection sets `rejected` and sends an email with the reason;
  - the decider becomes the assignee if nobody has taken it;
  - shared with exchanges and warranty; types `other`/`cancel` give 409.
- Receiving goods (`/receive`, `order.fulfill`):
  - exactly one entry per request line, back into stock + damaged = quantity (400 otherwise);
  - the quantity back into stock goes through `changeStock` with kind `return`, pointing to the order and the request; damaged goods are not recorded in the ledger;
  - records the variant actually received and a system message "Cửa hàng đã nhận hàng bạn gửi về" (the shop has received the goods you sent back).
- Proposing a refund (`/refund`, `support.handle`):
  - locks the order before the request, in the same order as cancellation;
  - suggestion = Σ(price × quantity returned − the line's discount × quantity returned / line quantity, rounded down), excluding the shipping fee;
  - a refund > the order's refundable amount gives 400; lower than the suggestion without a note gives 400;
  - a refund > 0 runs `createRefund` with `origin = return`, tied to the request;
  - the request becomes `resolved`, with an email stating the amount (or the sentence "không được hoàn tiền", no refund).
- `AdminSupportRequest` gains:
  - lines: the variant the customer holds, quantities back into stock/damaged;
  - decision, goods received;
  - `returnWindow`;
  - `returnRefund` (suggestion and refundable amount, only once goods are received and before closing; filled in by the route since it needs the DB);
  - the request's refunds.

  `PublicSupportRequest` gains the lines, the decision and the goods received time.
- Return windows: `GET`/`PUT /api/admin/return-windows`. Viewable with `content.edit`, `support.handle` or `order.view`; editable with `content.edit`. `null` removes the configuration. No change means no audit; the `return_window.update` audit uses a fixed id like the shipping fee.
- Web:
  - customers: the request form has the "Trả hàng" (return) type when the order has been delivered (choose line, quantity, reason); the request page shows the lines, accepted, goods received;
  - admin: `AdminSupportReturnPanel` (return window, accept/reject, per-line receive, refund proposal); the `/admin/return-windows` page and menu entry; new audit labels.
- Test `api/test/support-returns.test.ts`.
- The "past the return window" test calls `returnWindowSnapshot` directly with "now" moved later, since the order events table is append-only and the delivery time cannot be moved back.
- Results: 11 new tests pass; the whole API suite 681/681. The UI has not been tried in a browser; E2E is in ticket 07.

**Added after review (2026-11-18):**
- `PublicSupportRequest.refunds`: customers see the request's refunds right on the request page (refunding or refunded), displayed the same way as on the order page (sharing `toPublicRefunds`). `PublicRefund` moved to `shared/src/refunds.ts` so `support.ts` and `orders.ts` do not import each other.
- The admin list has the filter `returnOverdue=true` (requests sent past the return window, `overdueDays > 0`).

**Fixed after review (2026-11-18):**
- **Goods already received always count against the line's quantity**, however the request ends. `returnableQuantities` skips only finished requests whose goods were never received. A request whose goods have been received cannot move to `rejected` (409); it can only finish as `resolved`.
- **Recreated refunds keep the return request.** Migration `20261117001200_refund_retry_support` lets `origin = retry` carry `support_request_id`; `retryRefund` copies it from the failed refund. The request and the customer still see the new refund.
