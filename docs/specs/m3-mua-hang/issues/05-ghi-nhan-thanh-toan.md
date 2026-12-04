# 05: Recording payments

**What to build:**
- When the right amount arrives the order becomes fully paid, and the customer gets a confirmation email. There are two recording paths: the gateway's webhook, and a query when the customer returns to the result page.
- Money that is off, extra, or arrives for a cancelled order flags the order as needs reconciliation. The system does not resolve it by itself.
- The simulated gateway has a "Giả lập đã thanh toán" (simulate paid) button, to walk the whole flow locally.

**Blocked by:** 03 (Checkout and reservation)

**Status:** resolved

- [x] An append-only payment transaction table, with a trigger blocking updates and deletes. Each transaction has: order, amount, reference (unique), time, source (`webhook`, `query` or `simulator`), raw payload
- [x] A needs reconciliation flag, on the order or in a separate table, with:
  - reason: `amount_mismatch`, `paid_after_cancel` or `extra_payment`;
  - amount received and time;
  - status `open` or `resolved`.
- [x] One single payment recording function, giving the same result however many times it runs:
  1. Lock the order `FOR UPDATE`.
  2. Skip a transaction already recorded.
  3. Order in `pending_payment` and total received exactly equal to the total due: move to `paid` + `processing`, drop the reservation deadline, record an order event, queue the "payment received" email in the same transaction.
  4. Every other case: flag needs reconciliation with a reason, leave the order status unchanged.
- [x] A pure function verifying the PayOS webhook signature: HMAC-SHA256 over `data`, keys sorted alphabetically, `null` becomes an empty string
- [x] `POST /api/payments/payos/webhook` without sign-in:
  - a wrong signature returns 400, writes nothing;
  - already processed, or the transaction already recorded, returns 2xx.
- [x] `GET /api/orders/:code?token=…&refresh=1` queries the gateway by order code, records new transactions, then returns the order
- [x] The payment result page (`returnUrl`) calls `refresh=1` by itself
- [x] The simulated gateway has a "Giả lập đã thanh toán" button (exact amount) and accepts a different amount to try the mismatch case
- [x] The "payment received" email has an order summary, the total and a lookup link. The copy is a draft awaiting owner approval
- [x] HTTP tests, webhooks self-signed with the test checksum key:
  - right signature, right amount: the order becomes fully paid, the email is sent exactly once;
  - wrong signature: 400, nothing written;
  - the same webhook sent twice: only one transaction recorded;
  - `refresh=1` records the payment when there is no webhook yet;
  - webhook and query arriving together: recorded only once;
  - amount mismatch: needs reconciliation, the order stays unpaid;
  - extra money for a paid order: needs reconciliation `extra_payment`;
  - the transaction table cannot be updated or deleted (tried with direct SQL)

**Checkpoint:** after this ticket, the user tries the cart → checkout → simulated payment flow on their machine before continuing.

**Implementation decisions (2026-11-02):**
- Migration `20261102000500_payments`:
  - Table `payment_transaction` (`PaymentTransaction`): `order_id`, `amount` BIGINT > 0, `reference` unique (across the table), `paid_at`, `source` enum `payment_source` (`webhook | query | simulator`), `payload` JSONB, `created_at`. Trigger `payment_transaction_append_only` blocks UPDATE/DELETE/TRUNCATE.
  - The needs reconciliation flag lives in a separate table `reconciliation_item` (`ReconciliationItem`): `order_id`, `transaction_id` (unique, at most one item per payment), `reason` enum `reconciliation_reason`, `amount` (that payment's amount), `received_at`, `status` enum `reconciliation_status` (`open | resolved`, default `open`), `created_at`, `updated_at`. Index `(status, created_at)` for the list in ticket 10. Ticket 10 adds note/handler columns when needed.
  - Table `order_lookup_token` (`OrderLookupToken`: `token_hash` PK, `order_id`): extra lookup tokens issued for links in emails, since the DB only keeps the hash of the checkout token and cannot rebuild the link. `findOrderByToken` accepts both the checkout token and tokens in this table. `issueOrderLookupUrl(db, siteUrl, order)` (`api/src/orders/orders.ts`) issues a new token and returns the link; ticket 09 uses it for the handover email.
- The single recording function `recordPayment({ prisma, emails, siteUrl }, PaymentReceipt)` in `api/src/payments/record-payment.ts` returns `'paid' | 'flagged' | 'duplicate' | 'unknown_order'`. One transaction: lock the order by `code` `FOR UPDATE`, skip if the `reference` exists, record the transaction, sum all the order's transactions. An order in `pending_payment` with total received = `total` becomes `processing` + `paid`, `reserved_until = null`, event `paid` (actor `system`, `data: { amount, reference, source }`), email. Otherwise: reason `paid_after_cancel` if the order is `cancelled`, `extra_payment` if already `paid`, else `amount_mismatch`; event `payment_flagged` (adding `reason`). The same `reference` arriving in parallel for two different orders is stopped by the unique constraint and returns `duplicate`.
  - A `pending_payment` order past `reserved_until` that the expiry job (ticket 06) has not processed yet is still recorded as paid, since the goods are still reserved. Ticket 06 cancels orders under the same `FOR UPDATE` lock, so they do not collide.
  - Underpaying then paying the rest: the first payment becomes `amount_mismatch` (item stays `open`), the second makes the order paid. Accounting closes the item in ticket 10.
- `OrderEventKind` gains `paid` and `payment_flagged`.
- PayOS signature: `payosSignature`, `isValidPayosSignature` (constant-time comparison), `parsePayosDateTime` (PayOS's `yyyy-MM-dd HH:mm:ss` read as +07:00) in `api/src/payments/payos.ts`. Arrays become JSON with alphabetically sorted keys like the official SDK.
- `POST /api/payments/payos/webhook` (router `paymentRoutes(deps)`, `api/src/routes/payments.ts`): only open when `AppDeps.payosChecksumKey` is set (the server reads `PAYOS_CHECKSUM_KEY`; ticket 12 puts this variable into config and `.env.example`). Verifies the signature over the raw `data` before parsing; wrong or missing is 400 `VALIDATION_ERROR`, nothing written. Only records when `code` and `data.code` are `00`. An unknown order code (the test webhook when PayOS confirms the URL) still gets 200. Response `{ success: true }`. Schema `PayosWebhook` in `shared/src/payments.ts`.
- `GET /api/orders/:code?token=…&refresh=1`: checks the token first (wrong is 404, the gateway is not asked), then `payments.getPayment(code)` and `recordPayment` for each transaction with source `query`. A gateway error is logged and the order returned as is. `InMemoryPaymentGateway` gains `failGetPayment`.
- **Fix to ticket 03:** the `returnUrl` and `cancelUrl` sent to the gateway are `paymentResultUrl(siteUrl, code)` = `/don-hang/<code>?ket-qua=1`, without the token, so the payment gateway never sees a link that can view and cancel the order. The checkout page stores the token in `sessionStorage` (`rememberOrderToken`/`recallOrderToken`, `web/app/utils/orderToken.ts`, with try/catch) before going to the gateway; the `/don-hang/[code]` page takes the token from the `token` query (email link) or from sessionStorage. Without a token it tells the customer to open the order through the link in the confirmation email (`data-testid="order-token-missing"`). The test `link gửi cổng chỉ mang mã đơn…` (the link sent to the gateway carries only the order code) checks the gateway receives no token. Ticket 03's "Needs owner confirmation" item about `returnUrl` no longer applies.
- The result page is `/don-hang/[code]` itself with `?ket-qua=1`: it calls `refresh=1` by itself; an order still awaiting payment shows "Chưa nhận được thanh toán…" (payment not received yet…) with a "Kiểm tra lại" (check again) button (`data-testid="payment-pending"`).
- Simulated gateway: `POST /api/payments/simulator/paid` body `SimulatedPaymentRequest { orderCode, amount }`, registered only when `deps.payments` is a `SimulatorPaymentGateway`; calls `recordPayment` with source `simulator`, `reference` `SIM-<code>-<uuid>`; 204, unknown code 404. No sign-in needed. The `/thanh-toan-gia-lap` page has a "Số tiền chuyển (VND)" (amount transferred) field (`data-testid="simulate-amount"`, defaulting to the exact total) and the `simulate-paid` button; afterwards it returns to the same-origin `returnUrl`. `createTestApp({ simulator: true })` (and `shop(options)`, `appWithOwner(options)`) use the simulated gateway instead of the in-memory one.
  - For now `paymentGatewayFromEnv` always returns the simulated gateway, even in production, so the payment simulation API is open in every environment until ticket 12 (blocking production startup without PayOS keys). Must not be deployed for real before ticket 12.
- Email "Đã nhận thanh toán đơn hàng #<code>" (payment received for order #<code>): greets the recipient by name, each line (name, attributes, quantity, line total), shipping fee, total, a lookup link with a new token, a sentence saying they will be notified at handover to the carrier. **Needs owner confirmation** of the copy (draft).
- Smoke adds `/don-hang/100000?ket-qua=1` (frame, `noindex`) and checks the simulator page has the button and amount field. The flow was not walked in a browser (ticket 14).
- Tests: `api/test/payments.test.ts` (15 tests), helper `api/test/support/payos.ts` (`webhookData`, `signedWebhook` signing independently with `test-app.ts`'s `PAYOS_CHECKSUM_KEY`). Also covered: a webhook with an unknown order code, money arriving for a cancelled order (the cancelled order is built with prisma since there is no cancel path yet), a gateway error on `refresh=1`, a wrong token with `refresh=1`.

**Fixes after the whole-branch code review (see `implement-spec/review-fixes.md`):**
- When a payment makes the order `paid`, the order's open `amount_mismatch` items close by themselves with `resolution: settled_by_payment`, without `resolvedBy` (closed by the system). The `paid` event gains `settledReconciliationItemIds` when items were closed. Migration `20261103000100_reconciliation_settled_by_payment` adds the enum value and loosens the CHECK: only `restored` and `handled_externally` have a person who closed them.
- `api/test/payments.test.ts` reads results through `GET /api/admin/orders/:code` and `GET /api/admin/reconciliation`, with no SQL left except the trigger tests.
