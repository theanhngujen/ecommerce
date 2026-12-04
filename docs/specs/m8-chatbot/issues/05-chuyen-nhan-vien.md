# 05: Handoff to staff

**What to build:** From the chat widget, the customer confirms a handoff and creates an "other" support request created by the chatbot. Signed-in customers get their account attached; guests only need a name and email, and get an email with their own tracking link. Staff read the conversation transcript right inside the request.

**Blocked by:** 04

**Status:** resolved

- [x] Migration:
  - `SupportAuthor` gains `chatbot`;
  - `support_request` check: type `other` has an order, or an account, or a contact email created by the chatbot; other types still require an order;
  - the request's lookup token, stored hashed like `order_lookup_token` (table `support_request_token`, one token per email);
  - the conversation ↔ request link.
- [x] `POST /api/chat/handoff` (path changed, see decisions): conversation id (optional), name, email (guests), message. The title takes the model's summary, cut to 120 characters.
  - one handoff per conversation (409);
  - `RATE_LIMITS`: 3 handoffs per IP per day;
  - at most 3 unfinished requests per contact email (409).
- [x] The "request received" email for guests with a link `/yeu-cau/:code?token=…`.
- [x] The page `/yeu-cau/[code]` for guests: read, reply, attach images, reusing the M6b request page components; a wrong token is 404.
- [x] Chat widget: the handoff form, then the response time sentence from settings.
- [x] The staff request page: a "Cuộc trò chuyện với chatbot" (chatbot conversation) block, needing only `support.handle`.
- [x] The conversation deletion job (ticket 02) keeps conversations attached to a support request.
- [x] Tests:
  - guests can create a request with no order and no account; the email has a token link; a wrong token is 404;
  - signed-in customers get the account attached; the creator is `chatbot`;
  - limits of one per conversation, 3 per IP per day, 3 open requests per email;
  - the DB check blocks types other than `other` without an order;
  - `support.handle` staff can read the transcript; without permission they cannot.

Spec: "Handoff (extending M6b)".

## Implementation decisions

- **`POST /api/chat/handoff` instead of `/api/chat/conversations/:id/handoff`**, with an optional conversation id. When the chatbot is off or exhausted there may be no conversation yet, and the spec requires customers to still reach staff. Without a conversation a message is required (400).
- **The request token is a separate table `support_request_token`** (like `order_lookup_token`), not a column on the request: each email creates a new token (`requestUrl` in `support/emails.ts`), so a request has several tokens. Customers open it through `/api/support-requests/:code?token=…` (`contactSupportRoutes`, sharing M6b's customer route set; no new requests are created through this path).
- **DB constraint:** `support_request_order_check` allows requests with no order and no account when `created_by = 'chatbot'`; types other than "other" still require an order. Compared through `::text` since a newly added enum value cannot be used as a constant in the same transaction.
- **The contact (name, email)** is a third subject of `createSupportRequest` besides order and account. The 3 open requests limit counts by email (locked with `pg_advisory_xact_lock` on the email). The first message records `author = customer` (the customer's words), the request records `created_by = chatbot`.
- **Signed-in customers** are recognised with `optionalAuth` (the widget calls through `optionalAuthFetch`): the request is attached to the account, no name or email asked, the response has a `link` to the account page.
- **The 3 per IP per day limit** is counted after validating the data, so a customer who forgot the name does not lose an attempt. The 24-hour window makes the counter cleanup job's "longest window" 24 hours (previously 1 hour): counter rows are kept longer, blocking behaviour unchanged; the cutoff in `cleanup.test.ts` was updated.
- **One handoff per conversation:** the condition `support_request_id IS NULL` is in the UPDATE in the same transaction as creating the request; two simultaneous clicks roll back the second, 409.
- **Title:** the chatbot's latest `handoff` summary, cut to 120 characters; otherwise a default sentence. The first message is the customer's message, or when empty the default sentence "Khách chuyển từ trợ lý tư vấn…" (customer handed off from the shopping assistant…).
- **The customer asks for staff but the model does not call `handoff`** (trial runs: 1 in 3 times while viewing a product): the API proposes a handoff itself when the customer's message mentions staff or a real person (`chat/intent.ts`, with diacritics, without, English), using the customer's sentence as the title. A false match only highlights the button. The prompt also says "you must call handoff", but that is not reliable enough.
- **The transcript** is read from `chat_message` through the staff request detail route (`chatTranscript`). That route is open to `support.handle` and `order.view`, so warehouse and accountant can also read the transcript, as they can read the request's messages.
- **The `/yeu-cau/[code]` page** of M6b is shared: with `don` it opens by order as before; with only `token` it opens by the request's token, without the "Về đơn hàng" (back to order) link.
- **Chat widget:** the "Gặp nhân viên" (talk to staff) button opens a form (name, email when not signed in; message); after sending it shows the request number, the response time sentence and a link (signed in) or a "you will get an email" sentence. "Bắt đầu lại" (start over) clears the sent state.
- **Run on the local stack** (Playwright, phone 390px): a guest asks on the Coach Tabby page → clicks "Gặp nhân viên" → sends name, email, message → the widget says "Đã gửi yêu cầu #YC1001" (request #YC1001 sent); the email link (API log) opens the request page; the owner sees the request "chuyển từ chatbot" (handed off from chatbot) with the "Cuộc trò chuyện với chatbot" block. In that run the model did not call `handoff`, which led to `asksForStaff`.
- The transcript on the admin page shows raw text (markdown not rendered), like request messages.

## Comments

- Note from ticket 04: the page `web/app/pages/yeu-cau/[code].vue` already exists since M6b, opening requests with `?don=<order number>&token=<order lookup token>`. The link for guests without an order must share this page with another kind of token, not create a new page at the same path.
