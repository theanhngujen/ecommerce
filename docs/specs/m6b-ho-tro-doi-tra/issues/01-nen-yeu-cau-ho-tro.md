# 01: Support request foundation: creation, messages, status, assignee

**What to build:**
- Customers can send "other" requests through three paths:
  - from the order page through the lookup link (guests);
  - from the order page or the account page (signed-in customers);
  - staff creating one on their behalf.
- Both sides exchange messages in the request; staff have internal notes. Requests have a status and an assignee.
- Customers get an email when there is progress. The dashboard shows the number of waiting items.

This is the foundation for the later tickets: they add new types and each type's own handling.

**Blocked by:** none

**Status:** resolved

- [x] Migration:
  - the request number sequence;
  - type enum (all five types from the start) and status enum;
  - tables `support_request` (common columns per the spec) and `support_message`;
  - check: the four types other than `other` require an order.

  Per-type columns are added by later tickets.
- [x] Permission `support.handle` (owner, sales). Viewing requests: `support.handle` or `order.view`.
- [x] Module `api/src/support/`:
  - create a request (creator customer, staff or system; contact name and email taken from the order or account);
  - send a message (customer, staff, internal note);
  - status transitions per the spec. A customer message on `waiting_customer` moves the request to `in_progress`; a finished request gives 409;
  - take; assign (owner only, `staff.manage`);
  - a limit of 3 open requests per order (409).

  Every admin write goes through `audited()` (`support.create`, `support.reply`, `support.note`, `support.status`, `support.assign`).
- [x] Customer API:
  - `/api/account/support-requests` (list, create, detail, send message);
  - `/api/orders/:code/support-requests?token=…` (the same actions, by the order lookup token, a wrong token gives 404).

  Customers do not see internal notes or the assignee. Rate limits: create 5 per hour per IP, messages 20 per hour per request.
- [x] Admin API `/api/admin/support-requests`:
  - list filtered by status, type, assignee, `unassigned`; paged;
  - detail;
  - create on behalf, send a message or note (with an optional new status), take, assign.

  Admin order detail has the order's list of requests. The dashboard has the number of unassigned requests and the number waiting on staff (`new` + `in_progress`).
- [x] Customer emails (provisional), linking to the request page (account, or order lookup link with a fresh token):
  - request received;
  - staff replied;
  - request resolved / rejected.
- [x] Web:
  - customers: a "Gửi yêu cầu" (send a request) button on the order page, the order's request list, the request page (thread and reply box), a "Yêu cầu hỗ trợ" (support requests) section in the account;
  - admin: a "Yêu cầu hỗ trợ" section (list, detail, reply, internal note, take, assign, change status), dashboard counts, a request block on order detail.
- [x] HTTP tests:
  - creation through all three paths; another customer or a wrong token gives 404;
  - correct status transitions; a message on a finished request gives 409;
  - internal notes not exposed to customers;
  - taking and assigning (assigning by a non-owner gives 403);
  - more than 3 open requests gives 409; rate limits return 429;
  - emails at the right moments, none for internal notes;
  - audit has before and after.

Spec: "Model", "Rules" (status transitions), "Customer access", "Permissions", "Email", "Web" sections.

**Implementation decisions (2026-11-17):**
- Migration `20261117000700_support_requests`:
  - enums `support_request_kind` (all five types), `support_request_status`, `support_author`;
  - the request number sequence starts at 1001;
  - the `support_request` table also has `subject` (a title of 1–200 characters, to make the list readable) and `contact_email`/`contact_name`;
  - the `support_message` table.
- DB checks:
  - every type except `other` has an order; a request always has an order or an account;
  - `resolved_at` ↔ finished;
  - staff-created requests have a staff member;
  - staff messages have a staff member; internal notes are written only by staff.
- `api/src/support/support.ts`:
  - creating a request locks the order (or the customer row for requests without an order) `FOR UPDATE` then counts open requests. The limit of 3 also applies to an account's requests without an order;
  - every other change locks the request row;
  - taking moves a `new` request to `in_progress`. A request already taken by someone else gives 409 (the owner reassigns);
  - assigning checks that the assignee is active and has `support.handle`.
- Staff reply and change status in one call (`/reply` with `message`, `internal`, `status`):
  - with a message to the customer, one "replied" email is sent, with a closing sentence if it closes at the same time;
  - closing only sends a "resolved" or "not accepted" email;
  - internal notes send no email;
  - with no message and no status change nothing is written, not even audit.
- Customer access:
  - one set of routes shared by both paths (`support-customer.ts`), differing only in scope;
  - an account sees its own requests and those of orders linked to the account;
  - an order token sees the order's requests;
  - other people's requests are 404.

  `CreateSupportRequest` has an optional `orderCode` so the order page in the account can attach the request to the customer's own order. Someone else's order gives 404.
- Customers see staff messages under the name "Cửa hàng" (the shop), never the staff member's name.
- Email links:
  - requests with an account: `/tai-khoan/yeu-cau/<number>`;
  - guest requests: `/yeu-cau/<number>?don=<order number>&token=…` (a fresh order lookup token, only its hash stored).

  Not placed under `/don-hang/<number>/…`: Nuxt would turn the order page into a parent page.
- Request creation accepts only `kind: 'other'` in this ticket (other types give 400). Tickets 03–06 extend the schema along with their handling.
- Rate limits: `support-create:ip` 5 per hour, `support-message:request` 20 per hour.
- Admin:
  - the list defaults to "not finished", oldest first; filters by status (including `open`, `awaiting_staff`), type, `assignee` (id or `me`), `unassigned`, `orderCode`;
  - assigning uses the staff list (readable only by the owner), so the assign field shows only for the owner;
  - `AdminOrder.supportRequests` for the request block on order detail.
- The dashboard has two counts, "Yêu cầu chưa ai nhận" (unassigned requests) and "Yêu cầu chờ nhân viên" (requests waiting on staff). Both links carry a query, so permission is checked against the base page (`gate`): `canOpen` matches the whole path string against the menu, so a link with a query would find no menu item and show for everyone.
- Web:
  - `utils/supportClient.ts` (client for both paths), `SupportRequests.vue` (list and form), `SupportThread.vue` (thread and reply box);
  - pages `/yeu-cau/[code]`, `/tai-khoan/yeu-cau/[code]`;
  - request blocks on both order pages and the account page;
  - admin: `/admin/support` (list, detail, create on behalf), a menu entry, the block on order detail.
- Test `api/test/support-requests.test.ts` (12 tests).
- Results: 12 new tests pass; the whole API suite 656/656. The UI has not been tried in a browser; E2E is in ticket 07.

**Added after review (2026-11-18):**
- The create-on-behalf page `/admin/support/new` can create every type, as customers can. Entering an order number loads the order and shows only the types it allows: cancel when `canRequestCancel`; return, exchange, warranty when the order has been delivered. Line selection shares the `SupportLinesPicker` component with the customer form. Exchange suggestions for staff come from `GET /api/admin/support-requests/exchange-options?orderCode=` (`support.handle`).
- Requests without an order take the contact name from the account's latest shipping address (`findSupportCustomer`), since accounts have no name. With no order ever placed it stays empty.
