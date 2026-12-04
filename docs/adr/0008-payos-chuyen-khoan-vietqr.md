# Payment through PayOS (VietQR bank transfer)

**Superseded by ADR 0009 (ZaloPay), 2026-11-09.**

The business owner chose PayOS as the only payment gateway; the VNPAY documentation in the overview is only a reference for handling IPN, queries and refunds. PayOS accepts only Napas transfers via VietQR (no cards), has no sandbox and no refund API, so: PayOS sits behind a payment gateway interface, so automated tests use a simulator and self-signed webhooks; real trials use small transfers on the business's account; refunds are manual bank transfers by staff, then recorded in the system.

## Consequences

- Payment confirmation comes from two paths (a signed webhook, and the server querying itself when the customer returns), both calling one idempotent recording function; PayOS does not document whether webhooks are retried or duplicated.
- Money that does not match the order total, or arrives for an expired/cancelled order, is never handled automatically but goes to the Needs reconciliation list.
- Order codes are increasing integers because PayOS requires a numeric `orderCode`.
