# 01: Payment links by purpose

**What to build:**
- An order can have several payment links, each with a purpose (`full`, `deposit`, `remainder`). This prepares for pre-orders (deposit, then the remaining balance). For M3 in-stock orders, the behaviour customers see does not change.

**Blocked by:** none

**Status:** resolved

- [x] A payment link table: order, purpose, amount, gateway order id (unique), creation time, expiry. The migration moves the old `order.gateway_reference` into this table with purpose `full`, then drops the old column
- [x] Payment transactions have a purpose column, taken from the link the transaction belongs to. Old transactions have purpose `full`. The table stays append-only (trigger unchanged)
- [x] IPN, `return`, `refresh=1` and the expiry job find orders and query the gateway through the link table. Orders with several links go through all their links
- [x] M3 checkout creates a `full` link. M3 payment recording only counts `full` transactions as paid in full
- [x] All M3 tests (payments, expiry, reconciliation) still pass, with no changed expectations
- [x] Extra tests: an order created before the migration still `refresh=1`s and expires correctly (built with SQL); a duplicate gateway order id across two links is blocked

Spec: `docs/specs/m4-dat-truoc/spec.md`, "Payments" section.

**Implementation decisions (2026-11-14):**
- Migration `20261114000100_payment_links`:
  - enum `payment_purpose` (`full`, `deposit`, `remainder`);
  - table `payment_link` (check `amount > 0`, unique `gateway_reference`, index `(order_id, created_at)`);
  - copies each order with a `gateway_reference` into a `full` link, amount = `total`, the order's `created_at`, expiry = `created_at` + 15 minutes; then drops the old column and its unique index;
  - `payment_transaction.purpose` is added with `ADD COLUMN … NOT NULL DEFAULT 'full'` then `DROP DEFAULT`. `ADD COLUMN` does not fire the `UPDATE` trigger, so the append-only table needs no trigger disabled.
- Transactions have **no** foreign key to the link, only the `purpose` column. Linking old transactions would mean an `UPDATE` on an append-only table, and M4 does not need to know which link a transaction came through, only its purpose.
- `recordPayment` also takes `gatewayReference?`. The purpose is that of the link carrying that id **on the same order**. With no id, or no link found (orders from before the column, test IPNs signed with a `vnp_TxnRef` different from the fake gateway's id), it counts as `full`. The total received to become `paid` only adds `full` transactions; `deposit`/`remainder` payments on in-stock orders fall into the `amount_mismatch` reconciliation branch like any mismatch.
- Passing the link id: IPN and `return` pass `vnp_TxnRef`; `recordGatewayPayments(deps, { code })` reads the order's links itself (oldest first) and passes the id of the link being queried; the simulate button passes `gatewayReference` (optional in `SimulatedPaymentRequest`), taken from the `ref` parameter the simulated gateway adds to the URL.
- `cancelPaymentLink` became `cancelPaymentLinks(deps, { code, paymentLinks })`: cancels every link of the order, oldest first, errors per link only logged (the log also has `gatewayReference`). Callers select links with `PAYMENT_LINK_REFERENCES` (`record-payment.ts`).
- `PaymentLinkRequest` gains `purpose`. Fake gateway ids: a `full` link is still `String(orderCode)` (M3 tests unchanged); other links are `<order number>-<purpose>-<n>`, with `n` counted per order and purpose in the in-memory version, and 8 random hex characters in the simulated gateway.
- Admin order detail (`AdminPaymentTransaction`) gains `purpose`; the `PaymentPurpose` schema lives in `@ecommerce/shared`. The web does not show a label yet (ticket 10).
- **Left to ticket 07:** `vnp_TxnRef` (`<order number>T<creation time>`) is only unique to the second. Two clicks on "Trả phần còn lại" (pay remaining balance) in the same second would collide, and the `payment_link` unique constraint would block it. Ticket 07 needs a retry or a rate limit.
- ADR 0010 gains an addendum about where the id is stored.
- Tests: `api/test/payment-links.test.ts` (8 tests). The whole API suite, 41 files, 455 tests, passes locally (Docker Desktop).
