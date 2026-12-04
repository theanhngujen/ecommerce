# Spec: M6b — Support requests, returns, exchanges, warranty

**Status:** resolved

Sources: `docs/project-overview.md` (sections 2, 4, 5, 6, 7, 9), the Out of Scope of spec M6a (`docs/specs/m6a-huy-va-hoan-tien/spec.md`), and the requirements session of 2026-11-17 (23 questions, the user accepted every proposal). M6b is the second half of M6 in the M0 → M8 roadmap. It builds on M6a: cancelling orders that have received money, refunds (ADR 0014), return to stock, the `return` ledger kind. Architecture decisions: `docs/adr/0015-doi-hang-khong-tao-don-moi.md` (new), `docs/adr/0005-bao-hanh-chi-la-cam-ket-co-bang-chung.md`, `docs/adr/0014-hoan-tien-la-truc-rieng.md`.

## Problem Statement

After M6a, the shop can cancel and refund orders, but customers have nowhere to **ask** the shop for anything:
- A customer who wants to cancel a paid order, return shoes that do not fit, exchange a size, or report a faulty watch can only phone or message on Zalo.
- Staff have no work list, do not know who handles what, and have no history of the conversation. Goods that customers send back for a return or exchange have nowhere to be recorded against the order.
- The project overview requires returns and exchanges to have "someone responsible and a handling history". The chatbot in M8 also needs somewhere to hand requests to.

## Solution

Customers send a **support request** from the order page or the account page. Guests send through the order lookup link; staff can also create one on a customer's behalf. Each request has a type: cancel order, return, exchange, warranty, other. A request is a thread of messages; customers can attach images, and staff can add internal notes. Each request has one assignee and the status *new → in progress ⇄ waiting for customer → resolved / rejected*. Customers get an email when there is progress.

Each type has its own handling, reusing what already exists:
- **Cancel order:** staff cancel with the M6a action.
- **Return:** accept, the warehouse receives the goods (back into stock or written off as damaged), staff propose a refund, the accountant refunds as in M6a.
- **Exchange:** only to a variant of the same product at the same price (ADR 0015). The new goods are held from acceptance and shipped once the old goods have been received.
- **Warranty:** record the milestones of receiving the customer's item, sending it to the brand or repairing it, returning it to the customer, and the outcome.

Staff are warned when a return or exchange request is past the product type's **return window**; the system does not reject it automatically.

## User Stories

### Customers

1. As a customer, from the order page I want to send a request (cancel order, return, exchange, warranty, other), so I do not have to phone.
2. As a signed-in customer, I want to send a request not tied to an order (for example a product question), and see all my requests on the account page.
3. As a guest, I want to send and follow requests through the order lookup link I got by email.
4. As a customer, when returning I want to choose the line, quantity, reason and attach images.
5. As a customer, when exchanging I want to choose the variant I want instead (another size, colour), and know immediately whether that variant can be exchanged.
6. As a customer, when making a warranty claim I want to describe the fault and send images.
7. As a customer, I want to reply to staff in the request and get an email when staff reply.
8. As a customer, I want to see the request's status and outcome (accepted, goods received, refunded, exchange shipped with a tracking number, warranty outcome).
9. As a customer, I want to be able to cancel a paid order by sending a cancellation request while the goods have not been shipped.

### Sales staff (customer care)

10. As staff, I want the request list filtered by status, type, assignee, and an "unassigned" queue.
11. As staff, I want to take a request myself; the owner wants to assign requests to others.
12. As staff, I want to reply to the customer, write internal notes the customer cannot see, and change the status (waiting for customer, resolved, rejected).
13. As staff, I want to create a request on behalf of a customer who phoned, attached to their order.
14. As staff, I want to accept or reject return, exchange and warranty requests, with a message to the customer.
15. As staff, I want to see how many days a request is past the return window, and whether the product has a warranty commitment.
16. As staff, after the warehouse receives returned goods, I want to propose a refund amount (by default minus the voucher discount share, excluding the shipping fee).
17. As staff, I want to cancel the order from a cancellation request, with the request closing itself once the order is cancelled.
18. As staff, I want a flag on accepted exchange requests where the old goods have not arrived after 7 days.

### Warehouse staff, accountant, business owner

19. As warehouse staff, I want to record goods customers send back for return or exchange per line: back into stock or written off as damaged.
20. As warehouse staff, after receiving the old goods, I want to hand over the exchange variant with a tracking number.
21. As staff, for warranty, I want to record when the customer's item was received, when it was sent to the brand or repaired, when it was returned to the customer (tracking number), and the outcome.
22. As the accountant, I want to carry out refunds created by returns like any other refund.
23. As the business owner, I want to set the return window in days for each product type.
24. As the business owner, I want the dashboard to show the number of unassigned requests and the number waiting on staff.
25. As the business owner, I want every staff action on requests in the audit log.

## Implementation Decisions

### Model

- **Table `support_request`:**
  - an incrementing **request number** (its own sequence, customers see `#YC1001`);
  - **type** (`cancel`, `return`, `exchange`, `warranty`, `other`) and **status** (`new`, `in_progress`, `waiting_customer`, `resolved`, `rejected`);
  - order (may be empty; required for the first four types, DB check), customer account (may be empty), contact name and email (taken from the order or account);
  - assignee (staff, may be empty), creator (customer, staff or system), previous request (may be empty);
  - the **return window** captured at submission: number of days, delivery date, days overdue;
  - created time, resolved time.
- **Table `support_message`:** request, author (customer, staff), staff member, `internal` (internal note), content (1–5,000 characters), created time. Append-only, never edited.
- **Table `support_attachment`:** request, message (may be empty), file key in the `private` bucket, content type, size, uploader, created time.
- **Table `support_request_line`** (return, exchange, warranty):
  - order line, quantity (≥ 1), reason (for returns: `defective`, `wrong_fit`, `not_as_described`, `other`);
  - for exchanges: the variant to exchange to, the quantity held;
  - receipt result: quantity back into stock, quantity written off as damaged, the variant actually received.
- **Per-type parts** are nullable columns on `support_request`, with per-type checks:
  - decision (accepted or rejected, decided by, decided at);
  - goods received time;
  - exchange shipment: carrier, tracking number, handover time;
  - warranty: milestones and outcome (`repaired`, `replaced`, `rejected`, `refunded`, with a note);
  - the time the overdue exchange shipment flag was set.
- **Table `return_window`:** product type → number of days (empty means no warning).
- Stock ledger: `return` and `sale` lines gain `support_request_id` (may be empty). The old checks (pointing to the order) stay.
- `RefundOrigin` gains `return`, with `support_request_id` required when `origin = return`, following the same kind of check as `refund_origin_check`.

### Rules

- **Status transitions:**
  - a customer message on a `waiting_customer` request moves it to `in_progress`;
  - `resolved` and `rejected` are final, never reopened;
  - a message on a finished request returns 409;
  - a staff message does not change the status by itself; staff choose a status along with the message.
- **Return and exchange quantities on a line:**
  - the total quantity of non-rejected return and exchange requests never exceeds the line's quantity minus what earlier returns have already received;
  - can only be sent when the order is `completed` (delivered);
  - checked under the order's `FOR UPDATE` lock.
- **Cancel order:**
  - can only be sent when the order is `processing` + has received money + not yet handed over;
  - when `cancelPaidOrder` succeeds, every open cancellation request of the order moves to `resolved`, with a system message.
- **Return:**
  1. accept or reject (`support.handle`);
  2. receive the goods (`order.fulfill`): for each line, back into stock + written off as damaged = the requested quantity; the quantity back into stock goes through `changeStock` with kind `return`, pointing to the order and the request;
  3. propose a refund (`support.handle`): by default Σ(price × quantity returned − the line's discount prorated by quantity returned, rounded down to the dong), excluding the shipping fee; lower requires a note; creates a refund with `origin = return` through `createRefund` (ADR 0014);
  4. the request is `resolved` once the refund is proposed.

  The order stays `completed`. The voucher redemption does not change.
- **Exchange (ADR 0015):**
  - the variant to exchange to must be of the same product, a different variant from the line's, on sale, with a current price equal to the line's price. Checked at submission and at acceptance;
  - acceptance runs `reserveStock` on the new variant, 409 when short;
  - receive the old goods (as for returns), then hand over the new variant (`order.fulfill`): `changeStock` with kind `sale` takes it out of stock and releases the hold, with a tracking number, then the request is `resolved`;
  - rejection or finishing before shipping releases the hold;
  - a daily job flags accepted exchange requests where the goods have not arrived after 7 days; no automatic cancellation;
  - the **variant the customer currently holds** for a line is the exchange-to variant of the latest shipped exchange, or else the original variant. Receiving goods records stock for the variant actually received.
- **Warranty:**
  - shows a warning if the line's product has no commitment of type `warranty` (ADR 0005);
  - milestones are recorded in order: customer's item received → sent to the brand/repaired → returned to the customer (carrier, tracking number). No milestone touches stock;
  - the outcome `replaced` creates an exchange request for the same variant, linked to the warranty request; `refunded` creates a return request. Staff confirm before it is created.
- **Return window:** when a return or exchange request is sent, take the product type's number of days (with several product types, the smallest) and the delivery date (`delivered`), and compute the days overdue. Captured on the request. Nothing is blocked.

### Attachments

- Customers and staff can attach JPEG/PNG/WebP images, ≤ 5 MB each, at most 5 per message and 20 per request.
- The file type is checked by content (magic bytes), never trusting `Content-Type`. Images are reprocessed like existing product images to strip metadata.
- Images are stored in the `private` bucket; served through signed URLs with an expiry (5 minutes), only to people who can view the request.

### Customer access

- Signed-in customers: `/api/account/support-requests` (list, create, detail, send message, upload image), seeing only their own requests. Requests from guest orders already linked to the account also show here.
- Guests: `/api/orders/:code/support-requests?token=…` (list, create, detail, send message, upload image), using the order lookup token as in M3. A wrong token gives 404 as in M3.
- Customers never see internal notes, the assignee or the audit.
- Rate limits (`http/rate-limit.ts`, provisional figures): create 5 per hour per IP; messages 20 per hour per request; images 20 per hour per IP; at most 3 open requests per order (409).

### Permissions

- A new permission `support.handle` (owner, sales): take, assign (assigning to someone else is owner only, checked with `staff.manage`), reply, note, change status, create on behalf, accept or reject, propose a refund, record warranty milestones.
- Viewing requests: `support.handle` or `order.view`.
- Receiving returned goods and handing over exchanges: `order.fulfill`. Cancelling orders: `order.cancel_paid`. Executing refunds: `payment.refund`. Editing return windows: `content.edit`.
- Every admin write goes through `audited()`, with `support.*` actions.

### Email

Sent when a request is created, when staff reply (not for internal notes), on acceptance or rejection, when the exchange is shipped (with the tracking number), and when resolved. Links lead to the request page: through the account for signed-in customers, through the order lookup link with a fresh token for guests. The content is provisional.

### Web

- **Customers:**
  - the order page (token and account) has a "Gửi yêu cầu" (send a request) button (a form per type; returns and exchanges choose line, quantity, reason, variant to exchange to) and the order's list of requests;
  - the request page: messages, images, status, outcome, reply box;
  - the account has a "Yêu cầu hỗ trợ" (support requests) section.
- **Admin:**
  - a "Yêu cầu hỗ trợ" section: a list filtered by status, type, assignee, "unassigned", the overdue flag;
  - the detail page: message thread, internal notes, images, assignee, status; an action block per type (accept/reject, receive goods, propose refund, hand over the exchange, warranty milestones, a link to cancel the order);
  - order detail has a block with the order's requests;
  - the dashboard has two counts;
  - a "Hạn đổi trả" (return windows) page by product type.

## Testing Decisions

- HTTP tests on a real Postgres as in M6a. Prior art: `order-cancel-paid.test.ts`, `order-failed-delivery.test.ts`, `refunds.test.ts`, `product-images.test.ts` (image checks), `rate-limit.test.ts`.
- E2E:
  - a customer who has received the goods sends a return request with an image → staff accept → the warehouse receives → refund proposed → the accountant records a bank transfer → the customer sees refunded;
  - a size exchange request: goods held, old goods received, the new size handed over, the customer sees the tracking number.
- Behaviours that must be tested:
  - **Requests:** creation through all three paths; customers cannot see other people's requests (404); status transitions are right; a message on a finished request gives 409; internal notes are not exposed to customers; taking and assigning; rate limits and the 3 open requests; emails at the right moments.
  - **Images:** the right types are accepted; a fake file with an image extension gives 400; too large or too many gives 400; signed URLs are only returned to people who can view.
  - **Cancel order:** can only be sent when the conditions hold; cancelling the order closes the request.
  - **Return:** an excessive quantity gives 400/409; receiving records `return` on the right variant and request; the default refund subtracts the discount and excludes the shipping fee; the refund has `origin = return`; the order stays `completed`; the voucher redemption is unchanged.
  - **Exchange:** a variant with a different price, from another product or out of stock cannot be sent; acceptance holds goods; shipping before receiving the old goods gives 409; shipping takes from stock and records `sale`; rejection releases goods; the 7-day flag; further returns or exchanges follow the variant the customer holds.
  - **Warranty:** the warning without a commitment; milestones out of order give 409; no stock change; the replacement or refund outcome creates a follow-up request.
  - **Return window:** the right days overdue are captured; a product type without configuration gives no warning.

## Out of Scope

- The chatbot creating requests (M8); real-time chat; emails or notifications to staff.
- Exchanging to another product or another price (return then buy again); computing or charging shipping costs in the system.
- Computing warranty periods automatically; tracking customers' items sent to the brand as a separate warehouse.
- Automatically rejecting requests past the return window; automatically cancelling exchange requests whose shipment is overdue.
- Reopening finished requests; satisfaction ratings.
- Return and exchange reports (M7).

## Further Notes

- The GLOSSARY has a new **After-sale** section: **Support request**, **Internal note**, **Return**, **Exchange**, **Return window**.
- The 2026-11-17 session settled:
  - one support request entity with a type;
  - exchanges only to the same product, same price, no new order (ADR 0015);
  - three ways to send a request; a message thread and internal notes;
  - customers can attach images;
  - return windows by product type, warning only;
  - one spec;
  - statuses never reopen; one assignee, self-taken or assigned by the owner;
  - the `support.handle` permission;
  - the return flow refunds no shipping fee and gives back no voucher redemption;
  - exchanges hold goods from acceptance, ship after receiving the old goods, flag after 7 days;
  - several requests per order with a quantity limit;
  - exchanged goods can still be returned or exchanged again along the original line;
  - warranty records milestones, not stock;
  - cancellation requests use the M6a action;
  - emails to customers at four moments;
  - rate limits;
  - pre-orders treated like in-stock orders.
- **Confirmed by the business owner (2026-11-18):**
  1. A return window of 14 days from delivery for every product type. Migration `20261118000100_return_window_default` presets it for all five product types (already configured types are kept); edit it on the "Hạn đổi trả" page.
  2. The shop pays all shipping costs for returns, exchanges and warranty. The customer form and emails state this. The original order's shipping fee is still not refunded on returns.
  3. Email content: the business owner left it to the shop to write. Emails per moment (request received, reply, accepted, resolved, rejected) and per request type, in `api/src/support/emails.ts`.
  4. Figures confirmed as proposed:
     - exchanges: the customer sends the old goods within 7 days of acceptance, otherwise flagged (previously a provisional 14 days). The shop pays shipping, so 7 days is enough, and new goods are not held too long;
     - unchanged: at most 3 open requests per order (or per account); rate limits of 5 creations per hour per IP, 20 messages per hour per request, 20 images per hour per IP; images ≤ 5 MB, 5 per message, 20 per request; at most 5 units per line (the same as the purchase limit per variant).
