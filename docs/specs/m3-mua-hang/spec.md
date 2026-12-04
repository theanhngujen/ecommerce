# Spec: M3 — Buying in-stock goods

> The gateway changed to ZaloPay on 2026-11-09 (ADR 0009, superseding ADR 0008), then to VNPAY on 2026-11-11 (ADR 0010, superseding ADR 0009) because the ZaloPay sandbox needs test accounts issued by hand by ZaloPay. M3 only pays through the VNPAY sandbox, with no real money yet.

**Status:** resolved

Sources: `docs/project-overview.md` (sections 4, 5.1, 5.4, 5.5, 6.1, 10.1), the Out of Scope of spec M2 (`docs/specs/m2-ton-kho/spec.md`) and the requirements session of 2026-10-30 (35 questions, the user accepted every proposal). This is the third milestone in the M0 → M8 roadmap of phase 1 (launch). Architecture decisions: `docs/adr/0007-giu-hang-khong-tru-ton-hang-roi-ton-khi-ban-giao.md`, `docs/adr/0010-vnpay-thay-zalopay.md` (superseding `docs/adr/0009-zalopay-thay-payos.md`, which superseded `docs/adr/0008-payos-chuyen-khoan-vietqr.md`).

## Problem Statement

After M2, customers can see products, prices and which variants are in stock, but cannot buy anything on the website. The business still takes orders through messages, checks bank transfers against statements by eye, deducts goods in their heads and records tracking numbers somewhere else. Two customers can both claim the last variant, money arrives without anyone knowing which order it belongs to, and nothing shows which orders are paid but not yet shipped.

## Solution

Customers add variants to the cart, check out with shipping details, see the shipping fee and total, then pay on VNPAY's page (ATM card, international card or QR). At checkout the system rechecks prices and stock, creates the order and holds the goods for 15 minutes; when the right money arrives the order becomes paid in full, and on expiry the order cancels itself and releases the goods. Guests can buy without signing in and look up orders through the email link; customers with an account see their purchase history.

In the admin, warehouse staff see orders to pack, print packing slips, record the handover to the carrier with a tracking number (only then do goods leave stock, with a sale issue in the ledger), then mark delivered or failed delivery. Money that does not match an order goes onto a Needs reconciliation list for the accountant or business owner to decide; it is never handled automatically.

This milestone **has only in-stock goods and only pays through VNPAY** (sandbox in M3): no pre-orders (M4), vouchers (M5), cancellation of paid orders or refunds (M6).

## User Stories

### Customers: cart

1. As a customer, I want to add an in-stock variant to the cart from the product page, to buy several items at once.
2. As a customer, I want to change the quantity or remove a line in the cart, to adjust before checking out.
3. As a customer, I want the cart to stay intact when I reload the page or come back later, so I do not have to choose again.
4. As a customer, I want to see the number of items in the cart in the header on every page, to know what I have chosen.
5. As a customer, I want to be unable to choose more than 5 of the same variant, to know the limit immediately instead of being rejected at checkout.
6. As a customer, I want to be unable to add out-of-stock or discontinued variants to the cart, so I do not waste effort.

### Customers: checkout

7. As a customer, I want to check out without creating an account, entering just an email and phone number, to buy quickly the first time.
8. As a signed-in customer, I want the checkout form to prefill the address I used last time, so I do not retype it.
9. As a customer, I want to choose the province/city and ward/commune from the new administrative list, then type the house number and street, so the address is correct and the shipping fee can be computed.
10. As a customer, I want to see the shipping fee for the province/city as soon as I choose it, and whether my order gets free shipping, to know the total before confirming.
11. As a customer, I want to see each order line, selling price, shipping fee and total clearly before confirming, so there are no surprises.
12. As a customer, when the price has changed, the variant has been discontinued or there is no longer enough stock since I added it to the cart, I want to see each line's change and confirm again, so the system never orders at the new price by itself.
13. As a customer with a ground-shipping-only item in the cart, I want to see a note that delivery takes longer, so I am not surprised.
14. As a guest, I want to tick consent to the privacy policy before sending shipping details, to know how my data is used.
15. As a customer, I want to see links to the return and warranty policies that apply to the items in the order, to know the terms before buying.
16. As a customer buying with company money, I want to enter the company name, tax code and invoice address at checkout, so the accountant can issue an invoice without asking again.
17. As a customer, I want to add a note to the order, for delivery times or how to reach me.
18. As a customer, when the shop has not configured shipping fees, I want to see a notice that the shop is not ready to take orders, instead of placing an order with the wrong amount.

### Customers: payment

19. As a customer, after checking out I want to be taken to VNPAY's payment page for the exact amount, to pay by ATM card, international card or scanning a QR with a banking app.
20. As a customer, I want to know my goods are held for 15 minutes and how long is left, to pay in time.
21. As a customer, when I return to the website after paying, I want to see immediately whether the payment was recorded, even when the gateway's notification arrives late.
22. As a customer, I want an email confirming payment was received, with an order summary and lookup link.
23. As a customer, if I have not paid and want to stop, I want to cancel the order myself, so the goods are released for others.
24. As a customer, when I let 15 minutes pass, I want to see the order has expired and be able to check out again from the cart.
25. As a customer, when I pay the wrong amount or pay after the order has expired, I want the shop to see that money and contact me, instead of it being lost.

### Customers: following orders

26. As a customer, I want to view the order through the email link without signing in, to follow it from my phone.
27. As a signed-in customer, I want to see my purchase history with each order's status.
28. As a customer who bought as a guest, after registering and verifying the same email, I want to see my old orders in my purchase history.
29. As a customer, I want to see payment status and fulfillment status separately, to know "paid" differs from "delivered".
30. As a customer, I want an email when the order is handed over to the carrier, with the carrier name and tracking number, to follow the parcel myself.
31. As a customer, I want an email when delivery fails, knowing the shop will contact me.
32. As someone who received another person's lookup link, I can only view, not edit or cancel anything except cancelling an unpaid order.

### Warehouse staff: processing orders

33. As warehouse staff, I want the list of paid orders waiting to be packed, newest last, to pack in order.
34. As warehouse staff, I want to mark an order as preparing, so nobody else packs it twice.
35. As warehouse staff, I want to print a packing slip with SKU, product name, attributes, quantity and shipping address, to pick the right goods.
36. As warehouse staff, I want to record the handover to the carrier with the carrier name and tracking number, so the customer can track the parcel.
37. As warehouse staff, I want stock to drop and the stock ledger to record a sale issue line when I hand over, so stock matches the shelves.
38. As warehouse staff, I want to mark delivered or failed delivery after checking the status on the carrier's site.
39. As warehouse staff, when a stock count is lower than what is held for orders, I want to be blocked with the list of orders holding goods, to handle those orders first.
40. As warehouse staff, I want a "reserved" column next to stock on the Stock page, to know how much on the shelves already belongs to orders.
41. As staff, I want to cancel an unpaid order (for example the customer phoned to say they changed their mind), to release the goods immediately.

### Sales, accountant, business owner

42. As sales staff, I want to search orders by order number, phone or email, to answer calling customers.
43. As staff, I want to filter orders by order status, payment status and fulfillment status.
44. As staff, I want to view order detail with an action history: who did what, when.
45. As the accountant, I want the list of orders needing reconciliation with the amount received, the order amount and the reason (amount mismatch, money after expiry or cancellation).
46. As the accountant, when money arrives exactly matching the order total and stock is still available, I want to restore the order so it continues as a paid order.
47. As the accountant, after refunding by hand or handling outside the system, I want to close the reconciliation item with a required note (amount, bank transaction reference).
48. As the accountant, I want to see the order's company invoice details, to issue the e-invoice in separate software.
49. As the business owner, I want to configure shipping fees per province/city, a default fee and a free-shipping threshold.
50. As the business owner, I want every action on orders, reconciliation and shipping fees in the audit log.
51. As the business owner, I want only people with the right permission to view orders, handle fulfillment or reconcile money.

### Operations and development

52. As a developer running locally without VNPAY keys, I want to go through the whole purchase flow with a simulated gateway that has "simulate paid" and "simulate expired" buttons.
53. As an operator, I want the API to refuse to start in production if VNPAY keys are missing or sandbox keys are in use, so real orders are never taken through the simulator or sandbox by mistake.

## Implementation Decisions

### The order model

- The order table has an **order number**, an incrementing integer (its own sequence, starting at 100000), which is what customers see (`#100123`); the internal id stays a uuid. The gateway order id (VNPAY's `vnp_TxnRef`: the order number joined with the link creation time) is stored in `order.gateway_reference` (ADR 0010).
- Three independent statuses (GLOSSARY "Order status / Payment status / Fulfillment status"):
  - order: `pending_payment` → `processing` → `completed`, or `cancelled`;
  - payment: `unpaid` → `paid`;
  - fulfillment: `not_prepared` → `preparing` → `handed_over` → `delivered` or `failed`.
  M4 will add `deposit_paid` to payment; M6 adds refund states. An order at `failed` stays `processing` until M6.
- Status changes only follow the edges above; a wrong edge returns 409. Fulfillment only starts once payment is `paid`.
- Snapshot at checkout, never changing afterwards: each order line stores the variant id, SKU, product name, variant attributes, main image, selling price and quantity; the order stores the recipient name, phone, email, province/city, ward/commune, house number/street, note, shipping fee, subtotal, total, company invoice details (optional: name, tax code, address), and the ids of the return/warranty **policy versions** attached to the products in the order at that time.
- Orders carry `customer_id` when the customer is signed in. Guest orders have no `customer_id`; when a customer verifies their email, guest orders with the same email (compared lowercase) are attached to that account. Only verified emails can attach orders.
- Each order has a random **lookup token**, only its hash stored (like existing customer tokens), never expiring, allowing viewing the order and cancelling it while unpaid; nothing else can be changed.
- A signed-in customer's last-used address is stored on the customer (one copy, overwritten on each successful checkout); there is no address book.

### Holding goods and stock (ADR 0007)

- Add `reserved INTEGER NOT NULL DEFAULT 0` to variants, with checks `reserved >= 0` and `reserved <= on_hand`.
- Holding goods goes through the stock module, on the same locking path as `changeStock`: lock variants `FOR UPDATE` in id order, check `on_hand - reserved >= quantity` per line, add to `reserved`. If any line is short, no line is held.
- Releasing holds (cancellation, expiry) subtracts from `reserved`, without recording in the stock ledger.
- Handover to the carrier: in one transaction, lock the variants, subtract both `on_hand` and `reserved`, record one ledger line of the new kind `sale` (GLOSSARY "Sale issue") per order line, referring to the order (an `order_id` column on the ledger, check: kind `sale` requires an order).
- A stock adjustment (count, damaged, lost, other) that makes the new `on_hand` smaller than `reserved` returns 409, with the list of order numbers holding that variant; stock receipts are unaffected.
- "In stock" everywhere (product API, product cards, search, in-stock-first sort, JSON-LD `availability`, the Stock page) changes to `on_hand - reserved > 0`. The Stock page gains a reserved column.
- **Hold duration**: 15 minutes from order creation, configured in code. Paid orders no longer have an expiry.
- Expiry: on order creation, queue a pg-boss job `expire-order` running exactly at expiry; add a periodic job every minute scanning overdue `pending_payment` orders so none are missed when a job is lost. The expiry function is idempotent: it only cancels orders still `pending_payment` and overdue; before cancelling it queries the gateway once (if paid, record it and do not cancel; if the gateway fails, log and still cancel), releases the hold, calls the gateway to cancel the link (errors only logged; VNPAY has no cancel API so this step does nothing).

### Checkout

- The cart lives only in the browser's localStorage (a list of variant ids and quantities, with the price when added to detect price changes). The server does not store carts.
- `POST /api/checkout/quote`: takes the cart and province/city, returns each line with the current price, whether in stock, the shipping fee, the total; writes nothing. The checkout page calls it on open and when the province/city changes.
- `POST /api/checkout`: takes the cart (with the price the customer saw for each line), shipping details, optional invoice details, a note, and privacy policy consent (required for guests). In one transaction:
  1. check each line: the variant belongs to a published product and is in the published version, not discontinued, the current price equals the price the customer saw, quantity 1–5;
  2. if any line is wrong, 409 with `details` describing each line's change (new price, out of stock, discontinued), writing nothing;
  3. compute the shipping fee, create the order, hold goods (shortage is also a per-line 409), record the guest's privacy policy consent with its version;
  4. create a payment link through the payment gateway for the total, with an expiry equal to the hold duration.
  Returns the order number, the lookup token (only in this response), `checkoutUrl`, the expiry time.
- Creating the payment link calls out: if the gateway fails, everything rolls back (no order, no hold) and returns 502 "chưa tạo được thanh toán, thử lại" (could not create the payment, try again).
- Rate limits use the existing `enforceRateLimits` mechanism: 5 checkouts per hour per IP; at most 3 `pending_payment` orders per email and per phone number (counted in the DB, not a window counter). Provisional figures, awaiting the business owner's confirmation.
- Without a default shipping fee configured, `quote` and `checkout` return 503 "Cửa hàng chưa sẵn sàng nhận đơn" (the shop is not ready to take orders), like registration without a privacy policy.
- An order with at least one `ground_shipping_only` product has a flag in the response so the page shows the ground shipping note; no separate fee.

### Shipping fees

- A configuration table: a default fee, per-province/city fees, a free-shipping threshold (a subtotal at or above the threshold makes the shipping fee 0; empty means no free shipping). All VND, integers ≥ 0.
- The new administrative list (34 provinces/cities, wards/communes, with no district level since 01/07/2025) is stored statically in `@ecommerce/shared` as codes and names; the API and web share it to validate and display. No external API calls.
- Editing the shipping fee configuration needs `price.edit` (the shipping fee is a price customers pay); audited as `shipping.fee.update` with before/after. This decision is recorded in the ticket.

### Payments (ADR 0009)

- A payment gateway interface, injected into `createApp` like `Storage` and `EmailQueue`:
  - create a link (order number, amount, description, `returnUrl`, expiry) → `checkoutUrl` and the gateway order id (`gatewayReference`, stored on the order);
  - query by gateway order id → status (`pending`/`paid`/`failed`), transactions;
  - cancel the link by gateway order id (VNPAY has no cancel API: does nothing).
  IPN signature verification is not in the interface: it is a pure function using `vnp_HashSecret` (HMAC-SHA512 over the sorted, encoded `vnp_*` parameters), so tests can sign real IPNs.
- Three implementations: VNPAY (pre-signed payment URL, `querydr` queries through `fetch`), an in-memory fake for tests, and a **simulated gateway** for local use with its own payment page and buttons "Giả lập đã thanh toán" (simulate paid) and "Giả lập hết hạn" (simulate expired). Chosen by environment variables: with full VNPAY keys (`VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`) it uses VNPAY, `VNPAY_ENV` defaulting to `sandbox`; without keys it uses the simulated gateway. With `NODE_ENV=production` and missing keys or sandbox in use, the API stops starting with a clear message, unless `PAYMENT_SIMULATOR=allow` is set (smoke, docker compose on a machine).
- A single idempotent **payment recording** function, taking (order number, amount, transaction reference, source):
  - locks the order `FOR UPDATE`;
  - a transaction (reference) already recorded is skipped;
  - writes the payment transaction table (append-only, a trigger blocks updates/deletes): order, amount, reference, time, source (`webhook`/`query`/`simulator`), raw payload;
  - an order at `pending_payment` whose total received equals exactly the total → `paid` + `processing`, clears the hold expiry, queues the "payment received" email;
  - every other case (amount mismatch, order cancelled or expired, extra money for an order already `paid`) → flag **Needs reconciliation** with a reason; the order status never changes by itself.
- Two paths into that function:
  - `GET /api/payments/vnpay/ipn`: VNPAY's IPN, no sign-in needed, signature verified; returns JSON `{RspCode, Message}`: bad signature `97` (nothing written), order not found `01`, already recorded `02`, system error `99` so VNPAY retries, otherwise `00` (including unsuccessful transactions and mismatched amounts that went to reconciliation);
  - `POST /api/payments/vnpay/return`: the result page forwards the signed `vnp_*` parameters VNPAY sends when bringing the customer back; handled exactly like the IPN, source `return` (the user decided on 2026-11-12 because the sandbox's `querydr` fails, ADR 0010);
  - the result page (`returnUrl`) calls `GET /api/orders/:code?token=…` with the parameter `refresh=1`: the server queries the gateway by gateway order id and records new transactions, then returns the order.
  The expiry job also queries the gateway before cancelling, so it never cancels a paid order whose IPN has not arrived.
- The IPN URL is registered with VNPAY once, not sent per order; testing IPN on a local machine needs an HTTPS tunnel. Without IPN, payments are still recorded through `refresh=1` and the expiry job (ticket 16).

### Reconciliation

- An order needing reconciliation has a reason (`amount_mismatch`, `paid_after_cancel`, `extra_payment`), the amount received, the time, and a reconciliation status (`open`/`resolved`).
- Needs the new permission `payment.reconcile` (owner, accountant):
  - **Restore order**: only when the order is `cancelled` through expiry or cancellation, the total received equals exactly the total, and enough goods can be held again; the order becomes `paid` + `processing` like a normal payment, sending the payment received email. Not enough goods gives 409.
  - **Handled outside the system**: a required note; closes the reconciliation item, without changing the order status.
  Both are audited. Full refund tracking belongs to M6.

### Permissions

- `order.view`: owner, sales, warehouse, accountant — view the list, detail, packing slip, reconciliation list.
- `order.fulfill`: owner, warehouse — preparing, handover, delivered, failed delivery, cancelling unpaid orders.
- `payment.reconcile`: owner, accountant.
- Shipping fees: `price.edit` (existing).
- The admin menu and shortcuts declare permissions through `ADMIN_MENU_ITEMS` (CODING_STANDARDS "Web").

### API

- Public: `POST /api/checkout/quote`, `POST /api/checkout`, `GET /api/orders/:code?token=…` (with `refresh=1`), `POST /api/orders/:code/cancel?token=…`, `GET /api/payments/vnpay/ipn`, `POST /api/payments/vnpay/return`, `GET /api/shipping/regions` (the administrative list) — or return the list along with `quote`, per the ticket.
- Signed-in customers: `GET /api/account/orders`, `GET /api/account/orders/:code`, `POST /api/account/orders/:code/cancel`.
- Admin: the order list (filter by the three statuses, search by order number/phone/email, `PageQuery` paging), order detail with action history, fulfillment status changes (handover with required `carrier` and `trackingNumber`), cancelling unpaid orders, the reconciliation list and its two actions, reading and editing the shipping fee configuration.
- Every admin write goes through `audited()`; cancellation, expiry and payment recording by customers or the system are also written to the order's action history (actor customer/system), through an append-only order events table.
- Request/response schemas in `@ecommerce/shared`, errors with `AppError` and `fields`/`details` as today.

### Email

Through the existing `send-email` queue, enqueued in the same transaction as the status change:

1. payment received: order summary, total, lookup link;
2. handed over to the carrier: carrier, tracking number, lookup link;
3. failed delivery: the shop will be in touch.

No email when an order is created, when it expires or when the customer cancels.

### Web

- Customers: an "Thêm vào giỏ" (add to cart) button on the product page (for the selected variant, locked when out of stock or discontinued), a cart icon with the item count in the header, the cart page, the checkout page, the payment result page (`returnUrl`, calling `refresh=1` itself), the order page by token, a "Đơn hàng của tôi" (my orders) section in the account page. The cart, checkout, result and order pages are `noindex` and never SSR personal data.
- Simulated gateway: a web page (only present when the API uses the simulated gateway) showing the amount, order number and the two simulate buttons.
- Admin: Orders (list, detail, packing slip printable with CSS print), Needs reconciliation, Shipping fees; a "Đang giữ" (reserved) column on the Stock page; the dashboard adds the number of orders waiting to be packed and reconciliation items, by permission.
- `scripts/smoke.ts` adds the new customer pages (cart, checkout with `noindex`).

## Testing Decisions

- Tests check external behaviour, not implementation: call HTTP, read results through HTTP. `prisma` is only used to build state (CODING_STANDARDS "Test").
- **Seam 1 — HTTP** (supertest on a real Postgres, Testcontainers), as in M0–M2. Prior art: `stock.test.ts`, `stock-receipts.test.ts`, `customer-auth.test.ts`, `rate-limit.test.ts`, `availability.test.ts`.
- **Seam 2 — an in-memory fake payment gateway**, injected through `createTestApp` like `InMemoryStorage`/`InMemoryMailer`: records links created and cancelled, returns query states set by the test, and can simulate errors when creating links. IPNs are **signed by the test with the test's `vnp_HashSecret`** and then called over HTTP, so signature verification is real code. The VNPAY adapter is tested over fake HTTP (injected `fetch`), with signatures computed independently from the documented formula.
- **Seam 3 — the expiry job**: tests call the expiry function directly with a future `now`, then check through HTTP (like `cleanup.test.ts`; the exception is recorded in CODING_STANDARDS).
- **Seam 4 — Playwright E2E** on the `pnpm smoke --keep` stack with the simulated gateway: the customer adds to cart → checks out → simulates paid → warehouse staff prepare, hand over, delivered; checking stock, reserved, the stock ledger and statuses at each step. Replaces the "admin smoke" item in ticket 15.
- Behaviours that must be tested:
  - **Checkout:** creates the order, holds goods and returns the link; a changed price, discontinued, out of stock, product no longer published all give per-line 409 and write nothing; more than 5 per variant is rejected; a guest without privacy policy consent is rejected; no default shipping fee gives 503; a gateway failure when creating the link leaves no order and no hold; rate limits per IP and pending orders per email/phone.
  - **Shipping fees:** a province's own fee beats the default; reaching the threshold gives free shipping; the order stores the fee at checkout, later configuration changes do not change the order.
  - **Snapshot:** changing price, name or policy after checkout does not change the order; the order stores the right policy versions.
  - **Concurrent holds:** several customers ordering the last variant concurrently create exactly one order, the others get 409; `reserved` never exceeds `on_hand`.
  - **Payments:** an IPN with a valid signature and the right amount → paid in full, the email sent exactly once; an IPN with a bad signature returns `97` and writes nothing; the same IPN sent twice records one transaction (the second gets `02`); an unsuccessful transaction writes nothing; `refresh=1` records payment before any IPN; IPN and query arriving together record once; a mismatched amount → Needs reconciliation, the order still unpaid; money after expiry → Needs reconciliation, the order stays cancelled.
  - **Expiry and cancellation:** expiry queries the gateway first (paid means no cancellation, a gateway failure still cancels), releases the hold, cancels the link, reruns change nothing, paid orders untouched; customers cancel by token and through the account; a wrong token cannot view the order; paid orders cannot be cancelled.
  - **Processing orders:** preparing → handover subtracts `on_hand` and `reserved`, recording a `sale` ledger line referring to the order; handover without a tracking number is rejected; a wrong status edge gives 409; delivered → order completed; failed delivery keeps the order processing; handover and failed delivery emails.
  - **Stock:** "in stock" in the product API and search uses `on_hand - reserved`; adjusting below the reserved quantity gives 409 with order numbers.
  - **Reconciliation:** restoring an order when the conditions hold; restoring when goods are short gives 409; closing an item requires a note.
  - **Accounts:** signed-in customers' orders show in their history; guest orders attach to the account only after email verification; the last address is returned.
  - **Permissions and audit:** missing `order.view`, `order.fulfill`, `payment.reconcile`, `price.edit` gives 403 in the right places; each action is audited; the payment transaction table and order events table cannot be updated or deleted (triggers, tested with SQL).
  - **Startup:** in production, missing VNPAY keys or sandbox keys stop the API from starting.

## Out of Scope

- Pre-orders, deposits, a cart with both in-stock and pre-order goods (M4).
- Vouchers (M5).
- Cancelling paid orders, tracked refunds, returns, warranty, returning goods to stock after failed delivery or returns, support tickets (M6).
- Sales, revenue and collections reports (M7).
- COD, bank transfers reconciled by hand outside the payment gateway.
- Real-money payments through VNPAY (M3 only runs the sandbox); refunds through VNPAY's `refund` command (M6).
- Carrier API integration, weight-based fees, surcharges for ground-shipping-only goods.
- Staff creating orders for customers; editing orders after checkout (changing size, address); splitting an order into several parcels or partial delivery (one order = one parcel = one tracking number).
- Server-side carts or syncing across devices; a multi-entry address book.
- E-invoice integration (only invoice details are collected).
- Notifications by SMS, Zalo.

## Further Notes

- ADR 0007 (holding goods without subtracting stock, goods leave stock at handover) replaces ADR 0006's "in stock" condition; ADR 0008 records the original PayOS choice; ADR 0009 replaces it with ZaloPay (PayOS could not link the business's bank) and records the consequences: `app_trans_id` has a date prefix so it is stored in `order.gateway_reference`, there is no order cancel API, callbacks are always HTTP 200, the expiry job queries the gateway before cancelling, a sandbox exists. ADR 0010 replaces ZaloPay with VNPAY (the ZaloPay sandbox needs hand-issued test accounts) and records the consequences: the link is a pre-signed URL, `vnp_TxnRef` includes the creation time, the IPN is a GET with an `RspCode`, the IPN URL is registered once.
- The GLOSSARY has a new **Orders** section (cart, checkout, order, order line, guest, shipping fee, the three statuses, needs reconciliation, order cancellation, packing slip, handover, tracking number) and **reservation**, **sale issue** in the Stock section.
- Facts about VNPAY (2026-11-11, `sandbox.vnpayment.vn/apis/docs/`): see ticket 18 and `docs/vnpay.md`. Unverified points (the `querydr` signing algorithm, how VNPAY appends parameters to a return URL that already has a query, the timezone of `vnp_PayDate`, whether `vnp_ExpireDate` blocks payment) are checked on the sandbox in ticket 16.
- (History) Facts about ZaloPay (2026-11-09, `https://developers.zalopay.vn/v2/general/overview.html` and the sample repo `zalopay-samples/quickstart-payment-gateway`): see ticket 17. Unverified points (the request format, the query response fields, whether the callback `amount` includes discounts/fees, callbacks for expired orders) were to be checked on the sandbox in ticket 16.
- Real money through VNPAY (work after M3, before launch): the business signs a merchant contract with VNPAY, confirms the production URL, fee schedule and receiving money into TPBank; sets real keys with `VNPAY_ENV=production`, removes `PAYMENT_SIMULATOR`, registers the real IPN URL, tries one small transaction through both IPN and `refresh=1`.
- (History) Facts about PayOS (2026-10-30, from the official documentation): Napas bank transfers through VietQR only; `orderCode` is an integer, duplicates are errors; `expiredAt` is a Unix timestamp; webhooks are signed with HMAC-SHA256 over `data`, must return 2xx, and the webhook URL confirmation step calls the URL so it must be public (a tunnel when running locally); webhook retries or duplicates are not documented; statuses are `PENDING`, `PAID`, `UNDERPAID`, `CANCELLED`, `EXPIRED`, `PROCESSING`, `FAILED`; no sandbox, no refund API. The documentation does not confirm whether transfers can happen after a link expires, so the design assumes they can.
- Human work (`ready-for-human`, ticket 16): register a VNPAY sandbox at `pay.vnpaytest.vn/dev-registration`, put `VNPAY_TMN_CODE` and `VNPAY_HASH_SECRET` into `.env`; then the agent pays with an NCB test card through Playwright and checks the unverified points.
- Migrations follow the existing convention: hand-written SQL, `schema.prisma` kept in sync, triggers blocking updates and deletes on append-only tables.
- Confirmed (2026-11-23, the user deciding for the business owner): keep the figures and content below as they are.
  - the 15-minute hold;
  - at most 5 per variant per order;
  - limits of 5 checkouts per hour per IP and 3 orders awaiting payment per email or phone;
  - the shipping fee schedule per province/city, the default fee and the free-shipping threshold;
  - the content of the three customer emails (the agent drafted them in tickets 05 and 09).
  - money arriving after the hold expiry but before the expiry job runs (at most about 1 minute) still makes the order paid (ticket 05's choice, the goods are still held);
  - a customer who pays too little then pays the full amount again: the total received exceeds the order total, so the order is flagged and expires, and cannot be restored since the spec requires "the total received equals exactly the total"; the accountant handles it outside the system.
- Ticket split (2026-11-02): 16 tickets in `issues/`, run with `/implement-spec`. Starting order: 01 → 02 → 03; ticket 13 (CI) has no dependencies so it can run in parallel. The user paused to try the cart → checkout → simulated payment flow themselves after ticket 05.
- Gateway changes (2026-11-09): ticket 17 replaced ticket 12's real gateway part with ZaloPay. Second change (2026-11-11): ticket 18 replaced ZaloPay with VNPAY; ticket 16 became trying the VNPAY sandbox.
- **M3 is done when:** tickets 01–15, 17 and 18 are resolved, tests and E2E are green, and ticket 16 (VNPAY sandbox payment) has been done.
