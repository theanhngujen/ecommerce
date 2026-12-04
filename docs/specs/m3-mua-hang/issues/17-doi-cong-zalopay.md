# 17: Switching the payment gateway from PayOS to ZaloPay

> Superseded by ticket 18 (VNPAY, ADR 0010), on 2026-11-11. Kept as history.

**What to build:**
- A ZaloPay implementation of the payment gateway interface replacing PayOS (ADR 0009), working as soon as there are sandbox or real keys. Remove the PayOS code entirely.
- ZaloPay's callback records payments through `recordPayment`, like the PayOS webhook did.
- The expiry job asks the gateway before cancelling an overdue order.
- Project documents talk about ZaloPay instead of PayOS.

**Blocked by:** 12 (Real PayOS gateway). Replaces ticket 12's real gateway part.

**Status:** resolved

Facts about ZaloPay (read 2026-11-09, `https://developers.zalopay.vn/v2/general/overview.html` and the official sample repo `https://github.com/zalopay-samples/quickstart-payment-gateway`):
- Hosts: sandbox `https://sb-openapi.zalopay.vn`, real `https://openapi.zalopay.vn`.
- Create order `POST /v2/create`, fields `app_id, app_trans_id, app_user, app_time` (ms), `amount, item` (JSON string), `embed_data` (JSON string, with `redirecturl`), `description, bank_code, callback_url, expire_duration_seconds, mac`; returns `order_url`. `mac` = HMAC-SHA256 (hex) with key1 over `app_id|app_trans_id|app_user|amount|app_time|embed_data|item`.
- `app_trans_id`: at most 40 characters, starting with today's `yymmdd` in GMT+7, a duplicate gives `sub_return_code` -68. `expire_duration_seconds`: 300 to 2592000.
- Callback: body `{ data, mac, type }`, `data` being a JSON string; `mac` = HMAC-SHA256 with key2 over the `data` string. `data` has `app_id, app_trans_id, app_time, app_user, amount, embed_data, item, zp_trans_id, server_time, channel, merchant_user_id, user_fee_amount, discount_amount`. Return `{ return_code, return_message }`: `1` success, `-1` wrong MAC, `0` to have ZaloPay resend.
- Query `POST /v2/query`, `mac` with key1 over `app_id|app_trans_id|key1`; `return_code` `1` paid, `2` failed, `3` unpaid or processing. The merchant must query by itself when no callback arrives.
- No order cancellation API. There is `/v2/refund` (unused in M3).
- Unverified, for ticket 16 to check on the sandbox: whether requests go as a form or a query string (the sample uses a query string with an empty body); the full field names of the query response (`zp_trans_id`, `amount`, `server_time`?); whether the callback `amount` includes `discount_amount`/`user_fee_amount`; whether the callback arrives for expired orders.

Code:
- [x] `api/src/payments/zalopay.ts`: `ZaloPayPaymentGateway` following the old `PayosPaymentGateway` pattern (injected `fetch`, `baseUrl`; 15 second timeout; every error becomes `PaymentGatewayError`; no automatic retry). Pure functions `zalopayMac`, `isValidZaloPayCallback` (constant-time comparison), `appTransId(orderCode, now)` by GMT+7 date, `orderCodeFromAppTransId`. `app_user` is the order code, the customer's email or phone number is not sent. `bank_code` empty so the customer chooses how to pay. `cancelLink` does nothing, a comment gives the reason (ADR 0009)
- [x] Delete `api/src/payments/payos.ts`, `api/test/payos-gateway.test.ts`, `api/test/support/payos.ts`, `docs/payos.md`
- [x] Interface in `api/src/payments/gateway.ts`: `createLink` returns `{ checkoutUrl, gatewayReference }`; `getPayment(gatewayReference)`; `cancelLink(gatewayReference)`. The in-memory and simulated gateways use `String(orderCode)` as the reference. Drop comments and statuses only PayOS has
- [x] Migration `20261109001700_order_gateway_reference`: column `order.gateway_reference` TEXT unique, nullable; `schema.prisma` in sync. Checkout stores this reference; `refresh=1`, cancellation and the expiry job read it (an order without a reference skips the gateway call)
- [x] `api/src/payments/gateway-from-env.ts`: `ZALOPAY_APP_ID`, `ZALOPAY_KEY1`, `ZALOPAY_KEY2`, `ZALOPAY_ENV` (`production` by default, or `sandbox`); some keys missing throws; production without keys stops as before; `NODE_ENV=production` with `ZALOPAY_ENV=sandbox` also stops, unless `PAYMENT_SIMULATOR=allow`
- [x] `POST /api/payments/zalopay/callback` replaces `/payos/webhook`: only open while ZaloPay is in use; checks the MAC over the raw `data` string before parsing; parses with a shared schema; calls `recordPayment` with `reference` = `zp_trans_id`, `amount`, `paidAt` = `server_time`, source `webhook`. Always HTTP 200 with a body typed in shared: wrong MAC `-1`, recorded or already recorded `1`, unexpected error `0`
- [x] Cancelling on expiry (scheduled job, sweep job, simulate expiry button): ask the gateway first; if paid, record through `recordPayment` (source `query`) and do not cancel; on a gateway error, log and still cancel. Customer or staff cancellation does not ask the gateway
- [x] Checkout: `description` is "Thanh toán đơn hàng #<code>" (payment for order #<code>); `expire_duration_seconds` matches the reservation deadline
- [x] `AppDeps.payosChecksumKey` becomes the ZaloPay callback key; `server.ts`, `test-app.ts` follow
- [x] `.env.example`, `docker-compose.yml`, `scripts/smoke.ts`: `ZALOPAY_*` variables replace `PAYOS_*`; smoke still clears keys so it always uses the simulated gateway
- [x] Web: `dat-mua.vue` changes the sentence "Thanh toán bằng chuyển khoản qua mã VietQR" (pay by bank transfer via VietQR) to paying through ZaloPay; `thanh-toan-gia-lap.vue` changes the "khóa PayOS" (PayOS keys) text

Tests (real HTTP, fake gateway):
- [x] `api/test/zalopay-gateway.test.ts`: requests with the right fields and the MAC computed independently by the formula above; `app_trans_id` on the right GMT+7 date around midnight (23:59 UTC+7 and 00:00 UTC+7); mapping of the query `return_code`; a network or gateway error makes checkout return 502 and reserve nothing
- [x] Callbacks self-signed with the test key2: right MAC becomes paid, email exactly once; wrong MAC `-1`, nothing written; a duplicate yields only one transaction; callback and `refresh=1` arriving together record once; money after cancellation goes to reconciliation
- [x] Expiry: the gateway reports paid, so the order becomes paid, not cancelled; a gateway error still cancels
- [x] Gateway choice: all keys means ZaloPay; one key missing throws; production without keys stops; production with `ZALOPAY_ENV=sandbox` stops

Documents:
- [x] `docs/zalopay.md` replaces `docs/payos.md`: gateway choice table, getting sandbox keys (`sbmc.zalopay.vn`) and real keys (`mc.zalopay.vn`), tunnel to the callback, what to check on the sandbox
- [x] M3 spec: the "Payments" section, user stories 19, 52, 53, the API section, Testing Decisions, Out of Scope, Further Notes talk about ZaloPay; the first line says "gateway switched to ZaloPay on 2026-11-09, ADR 0009"
- [x] Ticket 12: add a first line "Superseded by ticket 17 (ZaloPay)". Ticket 16: becomes the ZaloPay trial (sandbox first, real later), renamed `16-thu-zalopay-that.md`
- [x] `GLOSSARY.md`, `docs/project-overview.md`, `docs/specs/m0-m1-nen-mong-danh-muc/spec.md` (the line saying "PayOS payments"): fix the wording or add a note pointing to ADR 0009
- [x] Afterwards, `grep -ri payos` only finds ADR 0008, ADR 0009, ticket 12, ticket 17 and history notes

**Implementation decisions (2026-11-09):**
- The user decided on 2026-11-09: M3 only pays through the ZaloPay **sandbox**, no real money yet. `ZALOPAY_ENV` defaults to `sandbox`; a real host must set `ZALOPAY_ENV=production` explicitly. `NODE_ENV=production` + sandbox is still blocked unless `PAYMENT_SIMULATOR=allow`, so `docker compose up` on a machine works with sandbox keys thanks to `.env.example`'s `PAYMENT_SIMULATOR=allow`. Ticket 16 becomes `16-thu-zalopay-sandbox.md` ("ZaloPay sandbox trial"); real-money trials move to the spec's Further Notes (a task before opening for sale). "M3 done when": tickets 01–15, 17 resolved, tests and E2E green, ticket 16 (sandbox) done.
- `api/src/payments/zalopay.ts`: `ZaloPayPaymentGateway({ appId, key1, key2, env, callbackUrl?, fetch?, baseUrl?, now? })`, `ZALOPAY_HOSTS`, `zalopayMac(text, key)`, `isValidZaloPayCallback(data, mac, key2)`, `appTransId(orderCode, now)` = GMT+7 `yymmdd` + `_` + order code, `orderCodeFromAppTransId`. Order creation sends `item: '[]'`, `embed_data: {"redirecturl": returnUrl}`, `bank_code: ''`, `app_user` = order code, `expire_duration_seconds` = time until the reservation deadline (clamped to 300..2592000). Query: `1` → `paid` with one transaction (`reference` = `zp_trans_id`), `2` → `failed`, `3` → `pending`, other codes → `PaymentGatewayError`.
- Interface: `createLink` → `{ checkoutUrl, gatewayReference }`, `getPayment(gatewayReference)`, `cancelLink(gatewayReference)`. `PaymentInfo = { status: 'pending' | 'paid' | 'failed', transactions }` (dropping `amountPaid` and the PayOS-only statuses). `PaymentLinkRequest` drops `cancelUrl` (ZaloPay only has `redirecturl`); the simulated gateway no longer sends `cancelUrl` (the simulator page does not use it). `InMemoryPaymentGateway.payments`/`cancelled` keyed by string.
- `order.gateway_reference` (migration `20261109001700_order_gateway_reference`, unique, nullable). Checkout stores the reference after creating the link, in the same transaction. `recordGatewayPayments(deps, order)` in `record-payment.ts` is shared by `refresh=1` and expiry; an order without a reference is skipped. `cancelPaymentLink(deps, { code, gatewayReference })`.
- Expiry: `expireOrder(deps: ExpireDeps, orderId, overdueAt?)` asks the gateway when the order is still `pending_payment` and due; the simulate expiry button calls the same function without `overdueAt`. `ExpireDeps = CancelDeps + { emails, siteUrl }`; `Jobs` also takes `siteUrl`. `createTestApp` returns `expireDeps`.
- Callback `POST /api/payments/zalopay/callback`: shared `ZaloPayCallback`, `ZaloPayCallbackData`, `ZaloPayCallbackResult`. An unknown order code or malformed `app_trans_id` returns `1` (no need to resend); a valid MAC with unreadable `data` returns `0`. `AppDeps.zalopayCallbackKey` (key2).
- New variable `ZALOPAY_CALLBACK_URL` (not in the ticket): the tunnel URL when trying on a machine; empty means `SITE_URL` + `/api/payments/zalopay/callback`.
- Requests are sent as `application/x-www-form-urlencoded`. The documentation (read 2026-11-09, `developers.zalopay.vn/v2/general/overview.html`) says `/v2/create` and `/v2/query` accept form, JSON and XML; the query response has `return_code`, `return_message`, `sub_return_code`, `sub_return_message`, `is_processing`, `amount`, `discount_amount`, `zp_trans_id`; it does not say whether the callback `amount` includes discounts/fees; callbacks are only sent once money is collected.
- To check on the sandbox in ticket 16: whether form-urlencoded is accepted; whether the query response has `server_time` (without it the query time is used as `paidAt`); whether the callback `amount` includes `discount_amount`/`user_fee_amount`; callbacks for expired orders.
- Documents: `docs/zalopay.md` replaces `docs/payos.md`. Tickets 03 and 05 keep the word PayOS in their decisions as history notes.
