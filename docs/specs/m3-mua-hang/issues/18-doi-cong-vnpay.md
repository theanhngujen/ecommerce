# 18: Switching the payment gateway from ZaloPay to VNPAY

**What to build:**
- A VNPAY implementation of the payment gateway interface replacing ZaloPay (ADR 0010), working as soon as there are sandbox or real keys. Remove the ZaloPay code entirely.
- VNPAY's IPN records payments through `recordPayment`, like the ZaloPay callback did.
- The return page (`refresh=1`) and the expiry job ask VNPAY with the `querydr` command.
- Project documents talk about VNPAY instead of ZaloPay.

**Blocked by:** 17 (Switching the gateway to ZaloPay). Replaces ticket 17's real gateway part.

**Status:** resolved

Reason (the user decided 2026-11-11): only sandbox test payments are needed. ZaloPay's public sandbox merchant only allows paying with the ZaloPay sandbox app, and that app needs a ZaloPay test account issued by hand. VNPAY allows self-service sandbox registration and paying with a test card right in the browser.

Facts about VNPAY (read 2026-11-11):
- **Sources:**
  - `https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html`
  - `.../truy-van-hoan-tien/querydr&refund.html`
  - `https://sandbox.vnpayment.vn/apis/vnpay-demo/`
- **Sandbox registration:** self-service at `https://pay.vnpaytest.vn/dev-registration`. VNPAY sends `vnp_TmnCode` and `vnp_HashSecret` by email.
- **Payment URL:** GET `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?...`. Built on the merchant side, no API call.
  - `vnp_*` parameters: `Version=2.1.0`, `Command=pay`, `TmnCode`, `Amount` (×100), `CurrCode=VND`, `TxnRef`, `OrderInfo`, `OrderType`, `Locale`, `ReturnUrl`, `IpAddr`, `CreateDate`, `ExpireDate`.
  - Dates as `yyyyMMddHHmmss`, GMT+7.
  - `TxnRef` must not repeat within a day.
  - `OrderInfo` is Vietnamese without diacritics, no special characters.
  - Do not send `vnp_SecureHashType`.
- **Signature:** HMAC-SHA512 (hex) over the non-empty `vnp_*` parameters except the signature. Sorted ascending by name, URL-encoded `key=value` (spaces become `+`, per the PHP/Java samples), joined with `&`.
- **IPN:** GET, needs HTTPS. The URL is given to VNPAY once, not per order.
  - Parameters: `vnp_Amount`, `vnp_BankCode`, `vnp_PayDate`, `vnp_TransactionNo`, `vnp_ResponseCode`, `vnp_TransactionStatus`, `vnp_TxnRef`, `vnp_SecureHash`…
  - Success only when both `ResponseCode` and `TransactionStatus` are `00`. VNPAY's samples disagree (the PHP sample uses OR); AND was chosen.
  - Returns JSON `{RspCode, Message}`: `00` ok, `01` order not found, `02` already confirmed, `04` wrong amount, `97` wrong signature, `99` other error.
  - `00` and `02` make VNPAY stop sending. Other codes, or a timeout, make VNPAY resend up to 10 times, 5 minutes apart.
- **Return URL:** carries the same parameters as IPN. The documentation says to use it only for display, not to update the order there.
- **`querydr`:** POST JSON `https://sandbox.vnpayment.vn/merchant_webapi/api/transaction`.
  - The signature is over a `|`-joined string: `RequestId|Version|Command|TmnCode|TxnRef|TransactionDate|CreateDate|IpAddr|OrderInfo`. `TransactionDate` is the `vnp_CreateDate` from when the URL was built.
  - The response is signed over a `|` string of 15 fields.
  - `ResponseCode`: `00` ok, `91` transaction not found, `97` wrong signature, `99` other error.
  - `TransactionStatus`: `00` success, `01` not completed, `02` error.
- **Cancelling the URL:** no API. **Refunds:** there is a `refund` command, only M6 uses it.
- **Test card:** NCB `9704198526191432198`, `NGUYEN VAN A`, `07/15`, OTP `123456`.
- **Not in the documentation read:**
  - the production URL;
  - the `querydr` signing algorithm (only says `hashWithSecureType`);
  - the time zone of `vnp_PayDate`;
  - how parameters are appended to a return URL that already has a query.

- [x] `VnpayPaymentGateway`: a pre-signed payment URL; `getPayment` through `querydr` (verifying the response signature); `cancelLink` does nothing
- [x] `GET /api/payments/vnpay/ipn` maps `recordPayment` results to `RspCode` (ADR 0010)
- [x] (Added 2026-11-12, after the sandbox trial) `POST /api/payments/vnpay/return`: the result page forwards the signed `vnp_*` parameters to the API, handled together with IPN, source `return`; because the sandbox `querydr` returns `99` for every request (ticket 16)
- [x] `PaymentLinkRequest` gains `clientIp`; checkout passes the customer's IP
- [x] Environment variables `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_ENV` (default `sandbox`), `VNPAY_SERVER_IP`; production with sandbox or missing keys is blocked unless `PAYMENT_SIMULATOR=allow`
- [x] Remove the ZaloPay code, tests and documents; ADR 0010, `docs/vnpay.md`, the M3 spec, GLOSSARY, ticket 16 updated for VNPAY
- [x] Tests: URL and signature computed independently; `querydr` sends the right body and maps codes; IPN with right/wrong signature, duplicates, failed transactions, unknown order codes, money after cancellation, IPN and query arriving together

**Implementation decisions (2026-11-11):**
- **`vnp_TxnRef = <order code>T<yyyyMMddHHmmss>`** (link creation time, GMT+7), stored in `order.gateway_reference`; the column already exists so no migration is needed.
  - The creation time in the reference keeps it unique when the DB is reset. This is the lesson from ZaloPay (ticket 16).
  - The query reads `vnp_TransactionDate` back from this reference.
- **IPN response codes:**
  - `97`: wrong signature;
  - `01`: unknown `vnp_TxnRef`, a missing required field, or no such order;
  - `00`: an unsuccessful transaction (only logged), or `recordPayment` returned `paid`/`flagged`;
  - `02`: `duplicate`;
  - `99`: DB error.

  `04` is not used: amount mismatches already go to reconciliation.
- **`vnp_OrderInfo`** is the order description with diacritics and special characters removed (`asciiOrderInfo`). The simulated gateway still takes the description with diacritics.
- **`vnp_IpAddr`:**
  - When creating the link: `req.ip` (with `trust proxy`), dropping the `::ffff:` prefix.
  - When querying: `VNPAY_SERVER_IP`, default `127.0.0.1`.
- **`querydr` response:**
  - Code `91`, or status `01`, is `pending`.
  - `00` with `00` is `paid`: `reference` = `vnp_TransactionNo`, `amount` = `vnp_Amount/100`, `paidAt` = `vnp_PayDate` (the query time when missing).
  - Any other status is `failed`.
  - A response with a wrong signature or another error code throws `PaymentGatewayError`.
- **`VNPAY_HOSTS.production`** is taken from general knowledge (`pay.vnpay.vn`, `merchant.vnpay.vn`), with a comment "check when signing the contract".
