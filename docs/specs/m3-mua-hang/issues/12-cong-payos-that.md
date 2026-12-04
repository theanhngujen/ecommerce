> Superseded by ticket 17 (ZaloPay).

# 12: Real PayOS gateway (skeleton, no keys yet)

**What to build:**
- A PayOS implementation of the payment gateway interface, working as soon as keys exist. No PayOS account needed yet: keys stay empty in `.env.example`.
- The API picks the gateway from environment variables; in production, missing keys stop the API from starting.

**Blocked by:** 05 (Recording payments)

**Status:** resolved

- [x] Environment variables `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` in the config (Zod) and in `.env.example`. Empty in `.env.example`, with a comment saying where to get the keys
- [x] The PayOS adapter has three operations:
  - create link: `POST /v2/payment-requests`, `orderCode` is the order code, `expiredAt` is a Unix timestamp, the request is signed;
  - query: `GET /v2/payment-requests/{id}`, mapping the statuses `PENDING`, `PAID`, `UNDERPAID`, `CANCELLED`, `EXPIRED`, `PROCESSING`, `FAILED` and reading the transaction list;
  - cancel link.

  Use the official SDK if trustworthy, otherwise `fetch`. Record the reason in the decisions.
- [x] Gateway choice: all three keys means PayOS; missing keys means the simulated gateway; `NODE_ENV=production` with missing keys stops the API from starting with a clear message
- [x] Adapter tests with fake HTTP, never calling the real PayOS:
  - requests are well formed and correctly signed;
  - statuses map correctly;
  - network errors or PayOS errors become gateway errors, so checkout returns 502.
- [x] Test: in production, missing keys make startup fail
- [x] A short document in `docs/` or the README on filling in keys, running a tunnel and confirming the webhook URL (preparing for ticket 16)

**Implementation decisions (2026-11-02):**
- Sources read on 2026-11-02: https://payos.vn/docs/api/ (create, get, cancel, `confirm-webhook`), https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature, and the source of the official SDK `@payos/node` 2.0.5 (npm; https://github.com/payOSHQ/payos-lib-node): types `PaymentLinkStatus`, `Transaction`, how requests are signed and response signatures verified.
- **`fetch`, not the SDK.** The SDK is PayOS's own and trustworthy, but by default retries twice with a 60 second timeout (link creation runs inside the 30 second checkout transaction); we only need three calls; the signature already exists (`payosSignature`); no extra dependency. Behaviour follows the SDK: headers `x-client-id`/`x-api-key`, envelope `{ code, desc, data, signature }` with `code` `00` meaning success, verifying the response `data` signature when PayOS sends one.
- `PayosPaymentGateway` (`api/src/payments/payos.ts`, taking `{ clientId, apiKey, checksumKey, fetch?, baseUrl? }`):
  - create link `POST /v2/payment-requests` with `orderCode`, `amount`, `description`, `returnUrl`, `cancelUrl`, `expiredAt` (Unix seconds), `signature` = HMAC-SHA256 over `amount, cancelUrl, description, orderCode, returnUrl` (only these five fields, per the docs);
  - query `GET /v2/payment-requests/{order code}`: `PENDING`/`PROCESSING` → `pending`, `PAID` → `paid`, `UNDERPAID` → `underpaid`, `CANCELLED` → `cancelled`, `EXPIRED` → `expired`, `FAILED` → `failed`; an unknown status is a gateway error. Transactions take `reference`, `amount`, `transactionDateTime` (+07:00 time), keeping the original as payload;
  - cancel link `POST /v2/payment-requests/{order code}/cancel` with `cancellationReason: 'Đơn đã hủy'` (order cancelled);
  - every error (network, 15 second timeout, HTTP error, `code` other than `00`, wrong response signature, wrong format) becomes `PaymentGatewayError` (new, `gateway.ts`); checkout still turns it into 502. No automatic retry.
- `PaymentInfo.status` gains `underpaid` and `failed`. `PaymentTransaction` gains `payload?` (the gateway's original); `refresh=1` stores this payload on `query`-source transactions.
- Gateway choice in `api/src/payments/gateway-from-env.ts` (split from `gateway.ts` to avoid an import cycle), Zod schema `PaymentEnv`:
  - `payosKeysFromEnv(env)`: all three keys returns the keys; none (empty or whitespace counts as unset) returns `undefined`; **some but not all throws** in every environment.
  - `paymentGatewayFromEnv(env, siteUrl)`: keys → PayOS; no keys → the simulated gateway, except with `NODE_ENV=production` it throws "NODE_ENV=production cần PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY …" (production needs these keys).
  - `server.ts` calls it before connecting to the DB; `payosChecksumKey` comes from `payosKeysFromEnv`, so the webhook is only open while PayOS is in use. The `API đang chạy` (API running) log names the gateway.
- **The API image always runs with `NODE_ENV=production`** (`api/Dockerfile`), so the smoke/CI compose stack would stop if nothing were done. Chose an explicit opt-in flag `PAYMENT_SIMULATOR=allow`, effective only without keys:
  - `docker-compose.yml` passes `PAYOS_*` and `PAYMENT_SIMULATOR` with **empty** defaults (not `allow` by default, so a deploy that forgets the configuration stops instead of running the simulated gateway).
  - `scripts/smoke.ts` sets `PAYMENT_SIMULATOR=allow` and clears `PAYOS_*` (smoke never creates real links), so CI needs no secrets.
  - `.env.example` has `PAYMENT_SIMULATOR=allow` with a comment to remove it in production.
  - Consequence: `docker compose up` on a machine with an old `.env` (without this line) or without `.env` stops, with a message saying how to fix it. `pnpm dev` is not affected.
- Document `docs/payos.md`: gateway choice table, filling in keys from my.payos.vn, tunnel (cloudflared/ngrok to Caddy), confirming the webhook with `POST https://api-merchant.payos.vn/confirm-webhook` (PayOS sends a test webhook; the route returns 200 for unknown order codes).
- Tests:
  - `api/test/payos-gateway.test.ts` (19 tests): fake HTTP through an injected `fetch`; request format and signature checked independently against the documented formula; mapping of the 7 statuses; network, HTTP, error code and wrong signature errors. Over HTTP: checkout returns PayOS's `checkoutUrl`; a PayOS error gives 502 and reserves nothing; `refresh=1` records PayOS transactions.
  - `api/test/payment-gateway-env.test.ts` (6 tests), one of which actually runs `server.ts` with tsx under `NODE_ENV=production` and checks the API stops with the message.
  - New helpers: `payosResponseSignature` (`test/support/payos.ts`), `createTestApp({ gateway })`.
- Still open: the transfer description `DH<code>` is 8 characters; PayOS limits it to 9 characters for accounts not linked through payOS, so order codes from 10,000,000 need another look. No real PayOS response seen yet (ticket 16), especially the response signature of `GET` with the `transactions` array (done like the SDK).
