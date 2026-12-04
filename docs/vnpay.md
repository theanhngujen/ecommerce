# Connecting VNPAY

The real payment gateway is VNPAY (ADR 0010). It currently runs in **sandbox** only and takes no real money (user decision, 2026-11-11). Without keys, the API uses the payment simulator at `/thanh-toan-gia-lap`.

VNPAY documentation (read 2026-11-11):

- https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html
- https://sandbox.vnpayment.vn/apis/docs/truy-van-hoan-tien/querydr&refund.html
- https://sandbox.vnpayment.vn/apis/vnpay-demo/

## How the API picks a gateway

| VNPAY keys    | `VNPAY_ENV`           | `NODE_ENV`         | Result                                                    |
| ------------- | --------------------- | ------------------ | --------------------------------------------------------- |
| Both          | `sandbox` (default)   | not `production`   | VNPAY sandbox, IPN open at `/api/payments/vnpay/ipn`      |
| Both          | `sandbox` (default)   | `production`       | API refuses to start, unless `PAYMENT_SIMULATOR=allow`    |
| Both          | `production`          | any                | Real VNPAY                                                |
| Neither       | unused                | not `production`   | Payment simulator (`pnpm dev`, tests)                     |
| Neither       | unused                | `production`       | API refuses to start, unless `PAYMENT_SIMULATOR=allow`    |
| Only one      | any                   | any                | API refuses to start and names the missing key            |

The API Docker image always runs with `NODE_ENV=production`, so `docker compose up` on a local machine needs `PAYMENT_SIMULATOR=allow` in `.env` (already in `.env.example`), whether it uses the simulator or the sandbox. `pnpm smoke` clears the VNPAY keys and sets this variable itself.

A real deployment never sets `PAYMENT_SIMULATOR`: the simulator lets anyone report "paid", and the sandbox takes no real money.

## Getting sandbox keys

1. Register at https://pay.vnpaytest.vn/dev-registration. VNPAY emails the connection details: **vnp_TmnCode** (the terminal code) and **vnp_HashSecret** (the secret).
2. Copy them into `.env` (never committed, sandbox keys included):

   ```
   VNPAY_TMN_CODE=...
   VNPAY_HASH_SECRET=...
   VNPAY_ENV=sandbox
   PAYMENT_SIMULATOR=allow
   ```

3. Run `docker compose up --build`. When the `API đang chạy` log line shows `payments: "VnpayPaymentGateway"`, VNPAY is in use.

`vnp_HashSecret` signs payment URLs and query requests, and verifies the IPN signature (HMAC-SHA512).

## Paying in the sandbox

Place an order on the website, then on the VNPAY page choose **Thẻ nội địa và tài khoản ngân hàng** (domestic card and bank account), bank **NCB**, and enter:

| Field         | Value                 |
| ------------- | --------------------- |
| Card number   | `9704198526191432198` |
| Card holder   | `NGUYEN VAN A`        |
| Issue date    | `07/15`               |
| OTP           | `123456`              |

Other test cards, including failing cards (insufficient balance, locked card) and international cards, are at https://sandbox.vnpayment.vn/apis/vnpay-demo/.

After paying, VNPAY sends the customer to `/don-hang/<code>?ket-qua=1&vnp_...`. The result page does three things:

1. Sends the signed `vnp_*` parameters to `POST /api/payments/vnpay/return`. The API verifies the signature with `vnp_HashSecret`, then records the payment (source: return page; ADR 0010).
2. Removes the `vnp_*` parameters from the URL.
3. Loads the order with `refresh=1`.

Tried on 2026-11-12: order #100004 went through the whole flow, checkout → NCB card → back to "Đã thanh toán" (paid).

`querydr` (the VNPAY query, used by `refresh=1` and the expiry job) currently returns `99 Unexpected error` for every request in the sandbox. So for now only the return page and the IPN record payments.

## IPN (VNPAY reports the result to the server)

The IPN is the main recording path in production, because customers may close the browser before returning. It is optional when trying things locally, since the return page already records payments. To try the IPN:

1. Open an HTTPS tunnel to Caddy (port `HTTP_PORT`, default 80):

   ```sh
   cloudflared tunnel --url http://localhost:80
   ```

2. Send VNPAY the URL `https://<tunnel-address>/api/payments/vnpay/ipn`. The IPN URL is not passed per order: the documentation says to send it to VNPAY once set up, or register it on the sandbox merchant admin page if that option exists. When the tunnel address changes, register it again.

The IPN returns JSON `{ RspCode, Message }`:

- `00`: received (including unsuccessful transactions and mismatched amounts, which go to the Needs reconciliation list);
- `01`: order not found;
- `02`: already recorded;
- `97`: invalid signature;
- `99`: system error, so VNPAY retries.

VNPAY retries on any code other than `00`/`02`, up to 10 times, 5 minutes apart.

## To check in the sandbox

The documentation is unclear on the points below. Results of the 2026-11-12 trial are in ticket 16 (`docs/specs/m3-mua-hang/issues/16-thu-vnpay-sandbox.md`):

- The payment URL signature and the signature VNPAY sends back: **correct**. VNPAY accepts the URL; the project code verifies real signatures, and a changed amount fails.
- VNPAY appends `vnp_*` to a `vnp_ReturnUrl` that already has a query using `&`: **`ket-qua=1` survives**.
- `vnp_PayDate` is in **Vietnam time**: link created 10:50:12, paid at 10:50:57.
- The VNPAY page counts down to `vnp_ExpireDate` ("Giao dịch hết hạn sau 14:38"). Paying after expiry has not been tried.
- The `querydr` signing algorithm: **not verified**, because the sandbox returns `99` for every request.

## Real money (not done in M3)

Before opening sales:

- sign a merchant contract with VNPAY;
- confirm the production addresses (`VNPAY_HOSTS` in the code is based on general knowledge, not checked against the documentation), the fee schedule, and settlement to the TPBank account;
- set the real keys with `VNPAY_ENV=production`, remove `PAYMENT_SIMULATOR`, register the real IPN URL;
- ask VNPAY why `querydr` returns `99`, and its signing algorithm;
- try a small transaction, recorded through the IPN, the return page and `refresh=1`.
