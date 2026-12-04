# 16: VNPAY sandbox trial

**What to build:**
- Run the website locally with VNPAY sandbox keys, make a test payment on the sandbox (no real money) with a test card, and walk the whole recording path through `refresh=1` (`querydr`).
- IPN through a tunnel if the URL can be registered with VNPAY.
- Check the points ticket 18 could not verify from the documentation.

M3 is only done when this ticket is done. Real-money trials are not part of M3: recorded in the spec's Further Notes, to do before opening for sale.

Switched from ZaloPay to VNPAY on 2026-11-11 (ADR 0010, ticket 18), because the ZaloPay sandbox needs test accounts issued by hand. The ZaloPay trial results are kept at the end of the ticket as history.

**Blocked by:** 18 (Switching the payment gateway to VNPAY)

**Status:** resolved

Guide: `docs/vnpay.md`.

- [x] The user registers for the sandbox at `https://pay.vnpaytest.vn/dev-registration`, then fills `VNPAY_TMN_CODE` and `VNPAY_HASH_SECRET` into the local `.env` (not committed), keeping `VNPAY_ENV=sandbox` and `PAYMENT_SIMULATOR=allow`
- [x] `docker compose up`; the API log shows `payments: VnpayPaymentGateway`
- [x] Place an order, pay on the VNPAY page with the NCB test card (OTP `123456`), return to `/don-hang/<code>?ket-qua=1`. Result: the order becomes fully paid. The transaction has source `return` instead of `query`, because the sandbox `querydr` fails (see below)
- [x] Place an order, press cancel on the VNPAY page. Result: VNPAY returns `24`/`02`, the system records nothing, the order still awaits payment (it cancels itself when the reservation expires)
- [x] Check the unverified points (ticket 18), fixing code if different. Details in the results section:
  - the payment URL signature is right;
  - `vnp_*` are appended with `&`;
  - `vnp_PayDate` is Vietnam time;
  - the VNPAY page counts down according to `vnp_ExpireDate`;
  - **`querydr` could not be verified**.
- [ ] (Optional) HTTPS tunnel, register the IPN URL with VNPAY, pay an order. Expected: a `webhook`-source transaction. Not done
- [x] Record results and surprises in this ticket

## VNPAY sandbox trial results (2026-11-12, agent, Playwright on Edge)

**Signature**
- VNPAY accepts the payment URL signed by the project, with no signature error.
- The NCB card page shows the right amount (3,680,000 VND), the `vnp_TxnRef` code and a 15 minute countdown.
- The signature VNPAY sends back to the return page is verified as **valid** by `isValidVnpaySignature`; changing `vnp_Amount` makes it fail.

**Return page**
- The URL has the form `/don-hang/<code>?ket-qua=1&vnp_Amount=…&vnp_ResponseCode=00&…&vnp_SecureHash=…`.
- VNPAY appends parameters with `&`, so `ket-qua=1` survives.

**`vnp_PayDate`** is Vietnam time: the order created its link at `20261112105012` and paid at `20261112105057`.

**Surprise 1, a VNPAY-side error:** the sandbox `querydr` returns `{"vnp_ResponseCode":"99","vnp_Message":"Unexpected error"}` for every request.
- Tried: both SHA512 and SHA256 signatures, long and short `vnp_RequestId`, with and without `vnp_TransactionNo`, several IPs, real and fake transaction codes, even a wrong `vnp_TmnCode`.
- The only difference was without `vnp_TransactionDate`: it returns `99 "Parameter required"`.
- Conclusion: the error is on the VNPAY sandbox side. The `querydr` signing algorithm remains unverified.

**How it was handled (the user decided 2026-11-12):** record from the return page (ADR 0010).
- The result page forwards the signed `vnp_*` parameters to `POST /api/payments/vnpay/return`.
- The route shares its handling with IPN, source `return` (migration `20261112000100_payment_source_return`).

**Order results:**
- **#100003:** paid in a different browser from the one used to order (no token). Recorded by resending the stored signed parameters: became paid.
- **#100004:** the whole flow in one browser, checkout → NCB card → back to "Đang xử lý / Đã thanh toán" (processing / paid). A `return`-source transaction, 3,680,000, reference `15734235`.
- **#100006:** the customer cancelled on the VNPAY page, VNPAY returned `24`/`02`, nothing recorded.

**Still open, moved to before opening for sale:** ask VNPAY about the `querydr` error and that command's signing algorithm; test IPN through a tunnel.

## History: ZaloPay sandbox trial (before switching to VNPAY)

The old checkboxes (stopped when the gateway changed):

- (done) A sandbox app (using the public trial merchant `554` at https://developer.zalopay.vn/start/); fill `ZALOPAY_APP_ID`, `ZALOPAY_KEY1`, `ZALOPAY_KEY2` into the local `.env` (not committed), keeping `ZALOPAY_ENV=sandbox` and `PAYMENT_SIMULATOR=allow`
- (dropped) Run a tunnel to the local website, set `ZALOPAY_CALLBACK_URL=https://<tunnel>/api/payments/zalopay/callback`, `docker compose up`; the API log shows `payments: ZaloPayPaymentGateway`
- (dropped) Place a small order, pay on the sandbox page (the ZaloPay sandbox app or a test card). Expected: the order becomes fully paid, an email arrives, the transaction has source `webhook`
- (dropped) Place another order, pay while the tunnel is down, then return to the result page. Expected: the order is recorded through `refresh=1`, a `query`-source transaction
- (dropped) Check the unverified points (ticket 17), fixing `api/src/payments/zalopay.ts` if different:
  - whether form-urlencoded requests are accepted (the sample repo sends a query string with an empty body);
  - whether the query response for a paid order has `zp_trans_id`, `amount`, `server_time` (without `server_time` the code uses the query time);
  - whether the callback `amount` includes `discount_amount`/`user_fee_amount`;
  - whether the callback arrives for expired orders; whether paying after `expire_duration_seconds` has passed works.
- (dropped) Record results and surprises (if any) in this ticket

### ZaloPay trial results (2026-11-10, agent)

- Calling `ZaloPayPaymentGateway` directly with merchant `554`: `createLink` returns an `order_url` (`qcgateway.zalopay.vn`) and an `app_trans_id` of the form `261110_<code>`; `getPayment` of an unpaid order gives `pending`. So the form-urlencoded request and the order creation and query MACs are right.
- Query response for an unpaid order: `{"return_code":3,"sub_return_code":0,"is_processing":true,"amount":0,"zp_trans_id":0,"discount_amount":0}`, without `server_time`.
- Surprise 1: the `2553` key set from the documentation's sample code is rejected (`2/-402 Chữ ký không hợp lệ`, invalid signature); only `554` works.
- Surprise 3 (fixed): the old `app_trans_id` was `yymmdd_<order code>`, so resetting the DB and ordering again the same day (order codes restart from 100000) or someone else sharing merchant `554` would collide, ZaloPay returns -68 and checkout fails with 502. A random part was added: `yymmdd_<order code>_<8 hex>`; tried on the sandbox twice with the same order code 100000 on the same day, both created.
- Surprise 2: merchant `554`'s payment page only shows a QR code, no card, regardless of `bank_code`. Paying needs the user to scan with the ZaloPay sandbox app on a phone; the agent cannot do this, so the payment, callback, whether `amount` includes fees/discounts and expired order checks were left waiting for the user.
