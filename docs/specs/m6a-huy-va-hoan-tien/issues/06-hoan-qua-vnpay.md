# 06: Refunds through VNPAY and the simulated gateway

**What to build:**
- The accountant carries out a refund with VNPAY's `refund` command instead of a manual transfer. The system splits the amount across the order's VNPAY transactions, newest first, and records the outcome: refunded, processing (settled by hand later), or failed.
- Locally and on the demo, the simulated gateway returns all three outcomes.

**Blocked by:** 01

**Status:** resolved

- [x] Check first, then record in the ticket's decisions and in ADR 0014 if it affects the model:
  - the hash algorithm of the `refund` command (VNPAY's algorithm-change page);
  - the production endpoint;
  - the refund window;
  - whether several partial refunds are allowed on one transaction;
  - whether the sandbox runs the `refund` command.

  If the sandbox cannot run it, keep the adapter, test it with unit tests, and state clearly that it has not been tried against the real gateway.
- [x] `PaymentGateway.refund(...)` returns `succeeded | processing | rejected` with a payload.
  - `InMemoryPaymentGateway`: tests preset the outcome.
  - `SimulatorPaymentGateway`: the amount's last digit `1` → `processing`, `2` → `rejected`, otherwise → `succeeded`.
- [x] VNPAY adapter:
  - builds the request per the `querydr&refund` documentation (`vnp_TransactionType` `02`/`03`, `vnp_TxnRef`, `vnp_TransactionNo`, `vnp_TransactionDate` from the original transaction's payload, `vnp_CreateBy` is the staff id);
  - signs in the documented field order; verifies the response signature;
  - mapping: `00`+`00` → `succeeded`; `00`+`05`/`06` or `94` → `processing`; otherwise → `rejected`.
- [x] `POST /api/admin/refunds/:id/vnpay` (`payment.refund`), under the order's `FOR UPDATE` lock:
  - splits the amount across transactions sourced from the gateway (not manually entered transactions), newest first, each up to its unrefunded part;
  - when several transactions are needed, splits the refund into several `pending` records in the same transaction, before calling the gateway;
  - calls the gateway **after** commit, once per record;
  - records the outcome and payload; `succeeded` sends the "Đã hoàn tiền" (refunded) email.

  Audit `refund.execute_vnpay`. A network error or a gateway 5xx leaves the record at `processing` with the reason, for the accountant to check and settle by hand.
- [x] Admin web: a "Hoàn qua VNPAY" (refund via VNPAY) button in the "Hoàn tiền" block, hidden when the order has no transaction refundable through the gateway. Shows the outcome right after the call.
- [x] Tests:
  - unit tests for the adapter's signature and response code mapping;
  - over HTTP with the fake gateway: the three outcomes;
  - a pre-order with two transactions is split correctly, newest first;
  - never refunding beyond a transaction's unrefunded part;
  - an order whose only transactions cannot be refunded through the gateway gives 409;
  - missing `payment.refund` gives 403.

Spec: "Refunds (ADR 0014)" section (execution through VNPAY), ADR 0010.

**Implementation decisions (2026-11-17):**
- **Sandbox check results** (recorded in ADR 0014):
  - A real `refund` call went to the VNPAY sandbox with the sandbox keys in `.env`, for a nonexistent original transaction (order number 999999, 10,000 VND), so no money was involved.
  - Both full and partial refunds returned `99 Unexpected error`. Signing with a deliberately wrong key also gives `99`. So the sandbox does not process this command, like `querydr` in ADR 0010, and the signature could not be verified.
  - The "Chuyển đổi thuật toán" (algorithm change) documentation page says version 2.1.0 uses HMAC-SHA512. The `querydr&refund` page only says `hashWithSecureType`; it states no refund window and no limit on the number of partial refunds.
  - The production endpoint is still the guess already in `VNPAY_HOSTS`.
- `PaymentGateway` gains two functions:
  - `canRefund(transaction)`:
    - VNPAY: the transaction is not from source `simulator` and its payload has a valid `vnp_TxnRef`;
    - simulated gateway: only transactions from source `simulator`;
    - in-memory gateway: by the `allowRefund` flag;
  - `refund(request)`, returning `succeeded | processing | rejected` with `message`, `payload`.
- VNPAY adapter:
  - `vnp_RequestId` is the refund id without dashes (32 characters). `vnp_CreateBy` is the staff id without dashes, not the email;
  - `vnp_TransactionDate` is taken from the original transaction's `vnp_TxnRef`;
  - type `02` when the transaction has never been refunded through the gateway and the amount equals the transaction, otherwise `03`;
  - a `00` response must have a valid signature; error codes are not signature-checked;
  - the outcome mapping lives in `refundOutcome`.
- Simulated gateway: an amount ending in `1` is processing, `2` is rejected, otherwise refunded.
- `api/src/payments/gateway-refund.ts`, function `executeGatewayRefund`, three steps:
  1. In `audited()` under the order lock:
     - split the amount across refundable transactions, newest first, each up to its part not yet refunded through the gateway;
     - if not enough, 409 ("hãy hoàn bằng chuyển khoản", refund by bank transfer instead);
     - when several transactions are needed, split the refund into several refunds. Only refunds created by order cancellation can be split; refunds from reconciliation or recreation point to exactly one item (unique), so they give 409;
     - every part moves to `processing` (`method = vnpay`). Audit `refund.execute_vnpay`.
  2. Call the gateway after commit. On a gateway error (`PaymentGatewayError`, network, HTTP) that part stays `processing` with the reason in its note, for the accountant to check and settle by hand. The command is never resent.
  3. In a new `audited()`: record each part's outcome.
     - refunded: event and the "Đã hoàn tiền" email;
     - rejected: becomes failed, with the reason recorded, and can be recreated;
     - audit `refund.gateway_result`.
- `method = vnpay` means "refunded through the gateway". Locally and on the demo, that gateway is the simulated one.
- `AdminPaymentTransaction.gatewayRefundable` and `AdminOrder.gatewayRefundable`: the part of the transactions still refundable through the gateway.
  - This number does not subtract pending refunds, since that very refund will go through the gateway.
  - The web shows the "Hoàn qua VNPAY" button when this number ≥ the pending refund's amount.
  - To compute it, `loadAdminOrder` also takes the payment gateway; `adminReconciliationRoutes` and `adminRefundRoutes` take the gateway too.
- Web: the "Hoàn qua VNPAY" button (with `confirm`) in the "Hoàn tiền" block. The outcome shows immediately in the refund's status and note. Audit labels for the two new actions.
- Tests:
  - `api/test/vnpay-refund.test.ts` (6 unit tests): fields sent, signature, `02`/`03`, code mapping, a response with a bad signature, HTTP/network errors, `canRefund`;
  - `api/test/refund-gateway.test.ts` (9 HTTP tests): the gateway's three outcomes, the gateway not answering, no refundable transaction, 403/404/409, a pre-order split into two refunds (remaining balance first, then deposit), the simulated gateway.
- The UI has not been tried in a browser; E2E is in ticket 07.
