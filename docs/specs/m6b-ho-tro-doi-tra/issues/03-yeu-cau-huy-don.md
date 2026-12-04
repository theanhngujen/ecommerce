# 03: Cancellation requests

**What to build:**
- Customers who have paid or paid a deposit can send a cancellation request while the goods have not been shipped.
- Staff open the M6a cancel action straight from the request. Once the order is cancelled the request closes itself.

**Blocked by:** 01

**Status:** resolved

- [x] Creating a `cancel` request: only when the order is `processing`, has received money (`paid` or `deposit_paid`) and is not yet handed over (`not_prepared`, `preparing`). Otherwise 409 with the reason. For unpaid orders the customer uses the existing cancel button.
- [x] When `cancelPaidOrder` succeeds, every open `cancel` request of the order moves to `resolved`, with a system message ("Đơn đã được hủy", the order has been cancelled), in the same transaction. The request's "resolved" email is not sent, since the customer already got the "Đơn đã hủy" (order cancelled) email.
- [x] Web:
  - the request form shows the "Hủy đơn" (cancel order) type only when the conditions hold;
  - the admin request page has a button opening the order's `AdminCancelPaidForm` (for users with `order.cancel_paid`).
- [x] Tests:
  - can and cannot be sent for each order state;
  - cancelling the order closes the request with a system message;
  - when the order has been handed over, the request stays open for staff to reply.

Spec: "Rules" section (cancel order).

**Implementation decisions (2026-11-17):**
- The condition for sending a cancellation request is the function `canRequestCancel` in `shared/src/orders.ts`, shared by the API (at creation) and the web (showing the "Hủy đơn" type): the order is `processing`, `paid` or `deposit_paid`, `not_prepared` or `preparing`. The function lives in `orders.ts` because `orders.ts` already imports `support.ts`; the other way round would be a circular import.
- `createSupportRequest`: reads the order state under the same `FOR UPDATE` lock used to count open requests. Failing the condition gives 409, with guidance: unpaid orders can be cancelled by the customer, delivered orders should send a return request. Every type except `other` without an order gives 400.
- `CreatableSupportKind` (`other`, `cancel`) is used for both customers and staff creating on behalf. Staff creating a cancellation request without an order number gives 400.
- `resolveCancelRequests` runs in the `cancelPaidOrder` transaction:
  - the order's open cancellation requests become `resolved`, with a system message;
  - no "resolved" email, since the customer already got the "Đơn đã hủy" email;
  - the order gets a new event `support_resolved` with the numbers of the closed requests.

  This applies to every path that cancels orders that have received money, including bulk cancellation (M6a ticket 04).
- If the order is handed over after the customer sent the request, the request stays open; staff reply and then close it.
- Web:
  - `SupportRequests` has a `canCancel` prop; when true the form has the option "Hủy đơn đã thanh toán" (cancel a paid order). Both order pages pass `canRequestCancel(order)`; the account page (no order) does not;
  - the admin request page has a "Khách xin hủy đơn" (customer asks to cancel) block (for users with `order.cancel_paid`). Clicking "Hủy đơn" loads `AdminOrder` and opens M6a's `AdminCancelPaidForm`. If the order can no longer be cancelled, staff are told so they can reply to the customer. After cancelling, the request is reloaded (now closed by itself);
  - a label for the `support_resolved` event.
- Test `api/test/support-cancel.test.ts` (5 tests). The UI has not been tried in a browser; E2E is in ticket 07.
- Results: 5 new tests pass; the whole API suite 670/670.
