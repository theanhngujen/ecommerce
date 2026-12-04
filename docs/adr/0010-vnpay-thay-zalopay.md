# Payment through VNPAY, replacing ZaloPay

The user switched the payment gateway from ZaloPay to VNPAY on 2026-11-11 (replacing ADR 0009). Reason: for now only sandbox payments are needed. The ZaloPay sandbox can create and query orders, but the public sandbox merchant only accepts payment through the ZaloPay sandbox app, and that app needs a test account issued by hand through ZaloPay's support group. VNPAY allows self-registration for the sandbox (connection details arrive by email) and payment with a test ATM card and a fixed OTP right in the browser, with no app.

The ZaloPay code had only run in the sandbox, with no real transactions, so it is dropped entirely. No data migration is needed: the `order.gateway_reference` column stays, only its content changes. VNPAY still sits behind the payment gateway interface (`api/src/payments/gateway.ts`). Tests use an in-memory gateway and self-signed IPNs; local runs use the payment simulator. Every payment recording path still goes through one idempotent function.

## Considered Options

- Keep ZaloPay and ask ZaloPay for a sandbox account: means waiting on ZaloPay; the user declined.
- Simulate ZaloPay callbacks locally: tests the project's code, but never actually pays in the sandbox.

## Consequences

- **The payment link is a pre-signed URL** (HMAC-SHA512), with no call to the VNPAY API. Checkout no longer has network errors at the link-creation step.
- **Customer data sent to VNPAY:** VNPAY requires the customer's IP (`vnp_IpAddr`), so the link request also carries `clientIp`. `vnp_OrderInfo` must be Vietnamese without diacritics and without special characters.
- **The transaction code `vnp_TxnRef`** has the form `<order code>T<yyyyMMddHHmmss>`, in Vietnam time when the link is created, and is stored in `order.gateway_reference`. (Added 2026-11-14, M4 ticket 01: an order can have several links (full payment, deposit, remaining balance), so the code moved to the `payment_link` table, one code per link; a transaction carries the purpose of the link it came through.)
  - VNPAY rejects duplicate codes within a day, and order codes restart when the DB is reset; the creation time in the code keeps it unique.
  - A query needs the exact link creation time (`vnp_TransactionDate`), so it is read back from this code.
- **The IPN URL is registered with VNPAY once**, not sent per order like the ZaloPay callback. VNPAY calls the IPN with GET over HTTPS. Response codes:
  - `97`: invalid signature, nothing recorded;
  - `01`: order not found;
  - `02`: transaction already recorded;
  - `99`: system error, so VNPAY retries;
  - `00`: everything else, including unsuccessful transactions and amounts not matching the order total.

  A mismatched amount is already on the Needs reconciliation list, so we do not return `04`: a retry from VNPAY would change nothing.

- **Treated as paid only** when `vnp_ResponseCode` and `vnp_TransactionStatus` are both `00`. VNPAY's sample code is inconsistent here; we chose the stricter check.
- **There is no API to cancel a payment URL.** The URL expires at `vnp_ExpireDate`, set to the reservation deadline. Money arriving for a cancelled order goes to the Needs reconciliation list as before.
- **Queries go through the `querydr` API.** The return page (`refresh=1`) and the expiry job query the gateway as with ZaloPay.
- **Recording from the return page** (user decision, 2026-11-12).
  - Reason: when tried in the sandbox, `querydr` returned `99 Unexpected error` for every request, even with a wrong signature and a wrong merchant code. So the fault is on VNPAY's side. The IPN needs a tunnel and a URL registered with VNPAY.
  - How: VNPAY sends the customer back with exactly the same signed parameter set as the IPN. The result page passes those parameters to `POST /api/payments/vnpay/return`, and that route handles them exactly like the IPN: verify the signature, record through `recordPayment`, source `return`.
  - The VNPAY documentation advises using the return page for display only. The system departs from that advice because the HMAC-SHA512 signature with `vnp_HashSecret` can only be produced by VNPAY and the system. Tampered parameters are rejected, and repeated submissions record only one transaction.
  - The IPN remains the main path in production, because customers may close the browser before returning.
- **Sandbox:** yes, with self-registration. Production refuses to start with sandbox keys, as it does with missing keys.
- **Still to check:**
  - The production address is not in the documentation read so far; check when signing the contract.
  - `querydr` does not work in the sandbox yet, so its signing algorithm (not stated in the documentation) is unverified. Try again later, or ask VNPAY.
- **Refunds:** VNPAY has a `refund` command on the same API; M6 will decide whether to use it.
