# 04: Policy consent, invoice details, rate limits

**What to build:**
- Guests must tick consent to the privacy policy before checking out. The consent is recorded with the policy version.
- Customers buying with company money can enter a company name, tax code and invoice address.
- The checkout page shows links to the return and warranty policies that apply to the items in the order.
- Checkout is rate limited, so nobody can reserve goods maliciously.

**Blocked by:** 03 (Checkout and reservation)

**Status:** resolved

- [x] `POST /api/checkout` takes a privacy policy consent flag. A guest without the flag gets 400 by field. The consent is recorded with the policy version, using the mechanism already in customer registration (ticket 05 of M0–M1)
- [x] Company invoice details are optional (name, tax code, address) and stored as a snapshot on the order.
  - A missing field is reported on that field.
  - Tax code: 10 digits, or 13 digits with a hyphen before the last 3.
- [x] The checkout page adds:
  - a consent checkbox with a link to the privacy policy, hidden when the customer is signed in;
  - a "Xuất hóa đơn công ty" (company invoice) section, collapsed by default;
  - a list of links to the return and warranty policies in force for the items, from `quote` or from the published policy version.
- [x] Rate limits through `enforceRateLimits`:
  - 5 checkouts per hour per IP (window counter);
  - at most 3 `pending_payment` orders per email (compared in lowercase) and per phone number (counted in the DB).

  Exceeding a limit returns 429 with a clear message.
- [x] HTTP tests:
  - a guest without consent is rejected, a signed-in customer needs none;
  - invoice details are stored correctly, missing fields are rejected;
  - exceeding the IP limit returns 429;
  - an email with 3 pending orders gets 429 on the fourth; after one expires or is paid, ordering works again

**Note:** the limit figures are provisional, awaiting owner confirmation (spec "Further Notes").

**Implementation decisions (2026-11-02):**
- Optional sign-in: middleware `optionalAuth(secret, audience)` in `api/src/auth/require-auth.ts`. Without an `Authorization` header the request passes as a guest; with the header the token must be valid, wrong or expired is 401 (not silently treated as a guest). Routes read `req.auth?.subjectId`. `POST /api/checkout` uses it and records `order.customer_id`; the `created` event has `customerId` when the customer is signed in. Ticket 11 filters account orders by `order.customer_id`. `POST /quote` does not read the session.
- Web: `useCustomerSession()` gains `signedIn()` (tries a refresh, does not throw) and `optionalAuthFetch(path, options)` (attaches the access token when signed in). The `/dat-mua` page submits the checkout through `optionalAuthFetch`. On 401 the page switches to showing the consent checkbox.
- Migration `20261102000400_checkout_consent_invoice`:
  - `order.privacy_policy_version_id` (FK `content_page_version`): the privacy policy version in force at a guest's order time, read with `findCurrentPrivacyPolicy` inside the checkout transaction. The consent time is the order's `created_at`. Check `customer_id IS NOT NULL OR privacy_policy_version_id IS NOT NULL`.
  - Signed-in customers get no consent recorded on the order, since they consented at registration (`customer_consent`). A column on the order was chosen instead of `customer_consent` because that table needs a customer account.
  - Without a published privacy policy, guests get 503 "Chưa thể đặt mua vì chính sách bảo mật chưa được công bố" (cannot check out because the privacy policy has not been published), like registration.
  - `invoice_company_name`, `invoice_tax_code`, `invoice_address`: all three or none (check constraint).
  - Indexes `(email, status)` and `(phone, status)` for counting pending orders.
- Shared: `CheckoutRequest` gains `acceptPrivacyPolicy` (optional boolean; a guest missing it or sending `false` gets 400 on field `acceptPrivacyPolicy`) and `invoice: InvoiceInfo` (`companyName`, `taxCode`, `address`). Schema `TaxCode` accepts `^\d{10}(-\d{3})?$`. `PublicOrder` gains `privacyConsent: { policyVersion, consentedAt } | null` and `invoice | null`. `CheckoutQuote` gains `policies: [{ slug, title }]`: the published return and warranty policies of the products still on sale in the cart, sorted by slug (sharing `livePolicyVersions` with order creation).
- Rate limits:
  - By IP: `RATE_LIMITS.checkoutPerIp` (5 per hour) through `enforceRateLimits`, counted after the body is valid, so 400 errors do not count while 409 (cart changed) does. `enforceRateLimits` takes an extra `message` parameter; checkout uses "Bạn đã đặt mua quá nhiều lần, vui lòng thử lại sau" (you have checked out too many times, please try again later).
  - By email and phone number: `enforcePendingOrderLimit(tx, res, { email, phone })` in `api/src/checkout/pending-orders.ts`, constant `MAX_PENDING_ORDERS_PER_CONTACT = 3`. Runs inside the checkout transaction, after `pg_advisory_xact_lock` on the email then the phone number, so parallel checkouts cannot exceed the limit. Only counts `pending_payment` orders with `reserved_until > now()`, so overdue orders the job (ticket 06) has not cancelled yet do not count. Exceeding it is 429 `RATE_LIMITED` with `fields` `address.email` or `address.phone`, and `Retry-After` is when the earliest order expires.
- Web `/dat-mua`: a consent checkbox with a link to the privacy policy, shown only when not signed in. The "Xuất hóa đơn công ty" section is a collapsed `<details>`, opening by itself when the server reports an error on its fields; leaving all three empty sends nothing. The policy links come from `quote.policies`. The checkout button is disabled until it is known whether the customer is signed in. Smoke unchanged: the new parts render only on the client.
- `OrderView` does not show company invoice details yet. Left for ticket 07 or 11, since ticket 05 is changing the order section.
- Tests: `api/test/checkout-guards.test.ts`. `shop()` now publishes a privacy policy and `checkout()` sends `acceptPrivacyPolicy: true` by default. Tests placing many orders in one app need to change `X-Forwarded-For` (over 5 per IP) and the email/phone number (over 3 pending orders). The "can order again" test builds the paid and expired states with prisma, since the HTTP paths of tickets 05/06 are not on this branch yet. The signed-in customer test reads `customer_id` with prisma, since there is no account order API yet.
- The `/dat-mua` page has not been viewed in a browser (ticket 14).
- Needs owner confirmation: the figures 5 per hour per IP and 3 pending orders per email and per phone number; and that a checkout rejected with 409 (cart changed) also counts toward the IP limit.
