# Spec: M4 — Pre-orders and deposits

**Status:** resolved

Sources: `docs/project-overview.md` (sections 3.2, 4, 5.2, 5.3, 5.4, 5.5, 6.1), the Out of Scope of spec M3 (`docs/specs/m3-mua-hang/spec.md`) and the requirements session of 2026-11-14 (23 questions, the user accepted every proposal). This is the fourth milestone in the M0 → M8 roadmap of phase 1 (launch). Architecture decisions: `docs/adr/0012-dat-truoc-nam-ngoai-gio-hang.md`, `docs/adr/0013-hang-ve-chia-cho-don-dat-truoc-trong-phieu-nhap.md`; holding goods per `docs/adr/0007-giu-hang-khong-tru-ton-hang-roi-ton-khi-ban-giao.md`.

## Problem Statement

After M3, customers can buy in-stock goods, but an out-of-stock variant only shows "Hết hàng" (out of stock). Today the business takes orders for incoming goods through messages: they note by hand who sent how much deposit, promise a delivery time, and when the goods arrive message each person to collect the rest. Nothing tells how many allocations of a shipment have been taken, who paid a deposit first, or which orders have goods but the customer has not paid the rest. When goods arrive, the warehouse adds stock, the website shows "in stock", and other customers can buy the goods promised to depositors.

## Solution

Sales staff open a **pre-order campaign** for a product, with the variants accepted, the number of **allocations** per variant, the deposit (a percentage), the expected delivery time, the closing deadline and the remaining balance deadline. When a variant has no in-stock goods but the campaign is open and has allocations left, the product page shows "Đặt trước" (pre-order) instead of "Hết hàng". Customers pre-order straight from the product page, without the cart. Before paying, the customer sees the total, the deposit, the remaining balance, the expected delivery time and the pre-order policy. Then the customer pays the deposit through VNPAY.

Staff update the campaign's supply progress, and each time the expected delivery time changes, depositors get an email. When the warehouse records a stock receipt, the arriving goods are allocated immediately to deposit-paid orders in deposit order. Orders that get all their goods held send the customer a "Hàng đã về" (goods arrived) email with a link to pay the remaining balance within the published number of days. Once paid in full, the order continues through packing, handover and delivery as in M3. When overdue, the order goes onto a list for staff to handle.

This milestone **does not yet cancel deposit-paid orders or refund** (M6), **has no vouchers** (M5), and **the cart still holds only in-stock goods** (ADR 0012).

## User Stories

### Customers: browsing and pre-ordering

1. As a customer, I want an out-of-stock variant that is available for pre-order to be labelled "Đặt trước", with the deposit and expected delivery time, to know I can still buy it.
2. As a customer, I want in-stock variants to show only "Mua ngay" (buy now), so I do not hesitate between two options for the same item.
3. As a customer, I want product cards to have a "Đặt trước" label when the product has no in-stock goods but has a variant available for pre-order, to know before opening the page.
4. As a customer, I want variants whose allocations are used up, or in a closed campaign, to show "Hết hàng", so I do not order something no longer accepted.
5. As a customer, I want "Đặt trước" to take me straight to that variant's pre-order page, choose 1–5 units and enter shipping details, without going through the cart.
6. As a customer, before paying, I want to see the subtotal, shipping fee, total, the deposit due now, the remaining balance, the expected delivery time, the remaining balance deadline after the goods arrive, and the pre-order policy, to understand the terms.
7. As a guest, I want to pre-order without signing in and look up my order through the email link, as when buying in-stock goods.
8. As a customer, I want to be told clearly if the price, deposit rate, availability or allocations changed when I confirm, so I am never charged differently from what I saw.
9. As a customer, I want to be told "Đã có hàng sẵn, hãy mua ngay" (now in stock, buy it now) if the variant came into stock while I was pre-ordering, so I do not pay a deposit and wait.

### Customers: deposit and remaining balance

10. As a customer, I want to pay the deposit through VNPAY within 15 minutes as when buying in-stock goods; when it expires the order cancels itself and frees the allocation.
11. As a customer, I want an email confirming the deposit was received, with the remaining balance and the expected delivery time.
12. As a customer, I want an email whenever the campaign's expected delivery time changes, so I do not have to ask.
13. As a customer, I want a "Hàng đã về" email with a link to pay the remaining balance and the deadline, once my order's goods have all arrived.
14. As a customer, I want a reminder email two days before the remaining balance deadline.
15. As a customer, I want to pay the remaining balance from the order page (through the lookup link or account), and if a payment attempt fails, try again without the order being cancelled.
16. As a customer, I want the order page to show separately the deposit paid, the remaining balance, the expected delivery time, whether the goods have arrived and the deadline, to know "deposit paid" differs from "paid in full".
17. As a customer, I want to be able to cancel a pre-order before paying the deposit, like an unpaid in-stock order.

### Sales staff: pre-order campaigns

18. As sales staff, I want to open a pre-order campaign for a published product, choosing variants and allocations per variant, the deposit rate, the expected delivery time, the closing deadline and the number of days to pay the remaining balance.
19. As sales staff, I want the system to block opening a second campaign while the product already has an open one, so customers never see two delivery promises.
20. As sales staff, I want to edit the expected delivery time and raise or lower allocations (not below the number taken), to reflect supply.
21. As sales staff, I want the deposit rate and the number of days for the remaining balance locked once the campaign has orders, so the terms customers agreed to never change.
22. As sales staff, I want to update the campaign's supply status (not ordered, ordered, in transit, issue) with an internal note.
23. As sales staff, I want to close a campaign by hand, and campaigns to stop accepting orders by themselves at the closing deadline, so we never take more than we can supply.
24. As sales staff, I want to see each campaign with each variant's allocations, deposits paid, awaiting deposit, arrived, and the list of orders in deposit order.
25. As sales staff, I want a "Đặt trước cần xử lý" (pre-orders needing attention) list with orders whose remaining balance is overdue and campaigns with an issue, to contact customers in time.

### Warehouse staff

26. As warehouse staff, when recording a stock receipt, I want to preview how many goods will be held for pre-orders and how many become in-stock goods, to pack correctly and never sell depositors' goods by mistake.
27. As warehouse staff, I want fully paid pre-orders to appear in the packing list like in-stock orders, and orders not fully paid to be unpackable.

### Sales, accountant, business owner

28. As staff, I want to filter the order list by kind (in-stock, pre-order) and by campaign, and see on order detail the deposit, remaining balance, quantity held, deadline and each transaction by purpose.
29. As the accountant, I want a mismatched deposit, a deposit arriving after the order was cancelled, or a remaining balance paid twice all to land on the Needs reconciliation list as in M3.

## Implementation Decisions

### Pre-order campaigns

- Campaign table: product, deposit rate (an integer 10–100), expected delivery time (from date, to date), closing deadline (a timestamp), days to pay the remaining balance (an integer ≥ 1, default 7), supply status (`not_ordered`, `ordered`, `in_transit`, `issue`) with an internal note, manual close time (`closed_at`, may be empty), creator, creation time.
- Campaign variant table: campaign, variant, allocations (an integer ≥ 1). Each variant appears once per campaign.
- A campaign is **open** when `closed_at` is empty and now is before the closing deadline. Each product has at most one open campaign: checked in the campaign creation transaction, locking the product row `FOR UPDATE`. There is no scheduling for the future, so a campaign opens as soon as it is created.
- The **allocations used** of a variant in a campaign is the total quantity of the campaign's pre-orders for that variant that are not `cancelled`. Computed when needed, not stored as a counter.
- A variant is **available for pre-order** when: the product is published and the variant is in the published version, the variant is not discontinued, `on_hand - reserved = 0`, the variant belongs to the product's open campaign, and allocations used < allocations.
- Editing a campaign: expected delivery time, closing deadline, allocations (not below allocations used, 409 otherwise), adding variants, supply status and note. Once the campaign has orders, the deposit rate and days for the remaining balance cannot be edited (409), and variants with orders cannot be removed. Closing by hand writes `closed_at`, and cannot be undone.
- Changing the expected delivery time emails every order of the campaign that is `deposit_paid` and not yet arrived. Other changes send no email.

### The order model

- Orders gain a **kind** (`standard`, `preorder`). A `preorder` order has exactly one order line and refers to the campaign. The order captures, never to change: the deposit rate, the deposit, the expected delivery time at order time, the days for the remaining balance, and the **pre-order policy** version (added to the order's policy versions as in M3).
- Deposit = (subtotal × rate / 100) rounded up to 1,000 VND. Remaining balance = total − deposit, including the shipping fee. Check constraint `0 < deposit_amount <= subtotal`.
- `preorder` orders gain the time the deposit succeeded (`deposit_paid_at`, used as the allocation order), the time the goods arrived (`arrived_at`), the remaining balance deadline (`remainder_due_at` = `arrived_at` + days), and the time the overdue flag was set (`remainder_overdue_at`).
- Order lines gain a **reserved quantity** (`reserved_quantity`, default 0, check `0 <= reserved_quantity <= quantity`). For `standard` orders it equals the quantity as soon as goods are held in M3. For `preorder` orders it grows with stock receipts.
- Payment status gains `deposit_paid`. The edges of a `preorder` order:
  - order: `pending_payment` → `processing` (when the deposit succeeds) → `completed`, or `pending_payment` → `cancelled`;
  - payment: `unpaid` → `deposit_paid` → `paid`;
  - fulfillment: as in M3, starting only when payment is `paid`.
  `standard` orders never pass through `deposit_paid`. A wrong edge gives 409.
- There is no cancel action at `deposit_paid` (neither customer nor staff). M6 will add it.

### Pre-ordering (ADR 0012)

- `POST /api/preorders/quote`: takes the variant, quantity, province/city. Returns the price, campaign, deposit rate, deposit, shipping fee, total, remaining balance, expected delivery time, days for the remaining balance, the pre-order policy link, and whether the variant is available for pre-order. Writes nothing.
- `POST /api/preorders`: takes the variant, quantity (1–5), campaign id, the price and deposit rate the customer saw, shipping details, optional invoice details, a note, consent to the privacy policy (required for guests) and consent to the pre-order policy (required for every customer). In one transaction:
  1. lock the variant and the campaign's variant row `FOR UPDATE`;
  2. check: the variant is available for pre-order in exactly the campaign the customer saw, price and deposit rate unchanged, allocations used + quantity ≤ allocations. If the variant now has in-stock goods, 409 with `details` `in_stock`. Other cases (new price, new deposit rate, allocations used up, campaign closed, discontinued) also give 409 with `details`, and nothing is written;
  3. compute the shipping fee, create a `preorder` order with a 15-minute hold (`reserved_until`, sharing M3's expiry job), but **without holding goods**: the order only takes allocations;
  4. create a payment link for the deposit amount.
  Returns the same as `POST /api/checkout`.
- Without a default shipping fee configured, `quote` and `preorders` return 503. Without a published pre-order policy version (a fixed slug, like the privacy policy), `preorders` returns 503, while `quote` still returns a quote with `preorderPolicy: null` so the page shows the product and the reason orders are not accepted (fixed after review 2026-11-16, per the decision in ticket 04).
- Rate limits and the number of `pending_payment` orders per email/phone share counters with `POST /api/checkout`.
- Expiry and cancellation of orders before the deposit: as in M3. Pre-orders hold no goods, so there is nothing to release; allocations free themselves since the order is `cancelled`.

### Payments

- The gateway order id moves from the column `order.gateway_reference` to a **payment link** table: order, purpose, amount, gateway order id (unique), creation time, expiry. The migration moves old data over with purpose `full`. Gateway queries (`refresh=1`, the expiry job) go through the order's links.
- Payment transactions gain a **purpose** (`full`, `deposit`, `remainder`), taken from the link the transaction belongs to.
- The payment recording function (M3) gains the following branches, still locking the order and idempotent:
  - a `preorder` order at `pending_payment`, a `deposit` transaction exactly equal to the deposit → `deposit_paid` + `processing`, records `deposit_paid_at`, clears `reserved_until`, sends the deposit received email;
  - a `preorder` order at `deposit_paid` whose goods have arrived, a `remainder` transaction exactly equal to the remaining balance → `paid`, clears the overdue flag if set, sends the payment received email;
  - other cases (amount mismatch, deposit arriving after cancellation, remaining balance paid when already `paid` or before the goods arrived) → Needs reconciliation with M3's existing reasons. The order status never changes by itself.
- Restoring a cancelled `preorder` order from reconciliation (M3): only possible when the amount received exactly equals the deposit and the campaign still has enough allocations for the variant (the campaign need not be open). The order becomes `deposit_paid` with `deposit_paid_at` at the restore time. Not enough allocations gives 409.
- Paying the remaining balance: `POST /api/orders/:code/pay-remainder?token=…` and `POST /api/account/orders/:code/pay-remainder`. Only usable when the order is `deposit_paid` and its goods have arrived, otherwise 409. Each call creates a new link for the remaining balance with a 15-minute expiry. An expired link does nothing to the order.

### Arriving goods (ADR 0013)

- Recording a stock receipt: in the same transaction, after adding `on_hand` for each line, the system takes the `preorder` order lines for that variant belonging to `deposit_paid` orders with `reserved_quantity < quantity`, sorted by `deposit_paid_at` then order number. Each line's `reserved_quantity` grows by min(shortfall, what is left of the receipt), and the variant's `reserved` grows by the same amount. This runs through the stock module, on the same locking path as `changeStock`.
- An order line that has just been fully held gives the order `arrived_at` = now and a `remainder_due_at`, and sends the "Hàng đã về" email with a link to the order page to pay the remaining balance.
- The rest of the receipt becomes in-stock goods. Stock adjustments and opening stock do not allocate goods.
- Adjusting stock below `reserved` still gives 409 as in M3, and the list of order numbers holding goods includes pre-orders.
- `POST /api/admin/stock/receipts/preview` (or added to the stock receipt form's check response, per the ticket): for the lines to be received, returns the quantity to be held for pre-orders, the number of orders involved and the quantity becoming in-stock goods. Writes nothing.
- Handing over a `preorder` order to the carrier works as in M3: subtracts `on_hand` and `reserved`, records `sale` in the ledger.

### Remaining balance deadline

- An hourly job:
  - emails a reminder to `deposit_paid` orders whose goods have arrived, not yet reminded, with ≤ 2 days left to `remainder_due_at` (marking the order as reminded so it is not sent again);
  - sets `remainder_overdue_at` on orders past `remainder_due_at` that are still `deposit_paid`, and records an order event (actor: system).
  Idempotent.
- Overdue orders still hold their goods and can still pay the remaining balance. No automatic cancellation, no forfeited deposit (M6).

### Display for customers

- The product API returns each variant's availability: `in_stock`, `preorder` (with the campaign's deposit rate and expected delivery time), or `out_of_stock`. It still returns no quantities or allocations (ADR 0006, cache `swr: 60`).
- Product cards and search results have a "pre-order" flag when the product has no in-stock variant but at least one variant available for pre-order. The "in stock" filter and the "in stock first" sort still count only in-stock goods.
- JSON-LD `availability`: `InStock`, `PreOrder` or `OutOfStock` in the same priority order.

### Permissions

- A new permission `preorder.manage` (owner, sales): create, edit, close campaigns; update supply status and expected delivery time.
- Viewing campaigns, pre-orders and the "Đặt trước cần xử lý" list: `order.view`.
- Recording stock receipts (including the automatic allocation): `stock.adjust`, as today.
- Every admin write goes through `audited()`. Allocation on receipt, goods arrived and the overdue flag are recorded as order events.

### Admin API

- Campaigns: list (filter open/closed, by product, `PageQuery` paging), detail (per variant: allocations, deposits paid, awaiting deposit, arrived; the list of orders in deposit order), create, edit, close.
- The order list gains filters by order kind, campaign, and "remaining balance overdue".
- "Đặt trước cần xử lý": orders with an overdue remaining balance plus campaigns at `issue` with deposit-paid orders.

### Email

Through the `send-email` queue, enqueued in the same transaction as the change:

1. deposit received: deposit, remaining balance, expected delivery time, lookup link;
2. expected delivery time changed: old and new times;
3. goods arrived: remaining balance, deadline, order page link;
4. remaining balance reminder;
5. payment received (remaining balance): reuses the M3 email.

Handover and failed delivery emails reuse M3.

### Web

- Customers: on the product page, a variant available for pre-order shows a "Đặt trước" button with the deposit and expected delivery time, instead of "Thêm vào giỏ" (add to cart). A pre-order page (`noindex`) has the quantity, shipping details, a money table (subtotal, shipping fee, total, deposit, remaining), the expected delivery time, the remaining balance deadline and a pre-order policy consent checkbox. The payment result page reuses M3. The order page (token and account) has a pre-order block with a "Trả phần còn lại" (pay remaining balance) button when payable. Product cards have a "Đặt trước" label.
- Admin: a Pre-orders section (campaign list, create/edit form, campaign detail, "Đặt trước cần xử lý"). The stock receipt form has a step previewing what is held for pre-orders. Order detail has a pre-order block and transactions by purpose. The dashboard adds the number of items needing attention, by permission. The menu declares permissions through `ADMIN_MENU_ITEMS`.
- `scripts/smoke.ts` adds the pre-order page (`noindex`).

## Testing Decisions

- Tests check external behaviour through HTTP as in M3. The seams stay the same: HTTP on a real Postgres, an in-memory fake payment gateway, job functions called directly with a future `now`, and Playwright E2E with the simulated gateway. Prior art: `checkout.test.ts`, `payments.test.ts`, `stock-receipts.test.ts`, `availability.test.ts`, M3's order expiry tests.
- E2E: staff open a campaign → a customer pre-orders an out-of-stock variant → simulated deposit payment → the warehouse records a stock receipt → the customer pays the remaining balance → the warehouse packs, hands over, delivered. Check on hand, reserved, the stock ledger and the three statuses at each step.
- Behaviours that must be tested:
  - **Campaigns:** create, edit, close; opening a second campaign for the same product gives 409; lowering allocations below allocations used gives 409; editing the deposit rate once there are orders gives 409; missing `preorder.manage` gives 403; changing the expected delivery time emails only deposit-paid orders not yet arrived.
  - **Display:** an in-stock variant is never `preorder`; allocations used up, a closed campaign, past the closing deadline and discontinued all give `out_of_stock`; the product flag and JSON-LD are right; the in-stock filter does not count pre-orders.
  - **Pre-ordering:** creates the order and a link for the deposit amount (rounded up to 1,000); does not touch `reserved`; a changed price, deposit rate or campaign, allocations used up and in-stock all give 409 with `details` and write nothing; missing pre-order policy consent is rejected; no pre-order policy gives 503; several customers racing for the last allocation concurrently give exactly one order.
  - **Deposit:** an IPN with the right amount → `deposit_paid` + `processing`, the email sent once; a mismatched amount → Needs reconciliation; expiry before the deposit → cancelled and allocation freed; a deposit after cancellation → reconciliation; restoring with allocations left works, with none left 409.
  - **Arriving goods:** a stock receipt allocates in deposit order, unit by unit, partial holds allowed; orders awaiting deposit get nothing; the rest becomes in-stock goods; fully held orders get the "Hàng đã về" email and a deadline; stock adjustments do not allocate; the preview matches the actual result; adjusting below the reserved quantity gives 409 including pre-order numbers.
  - **Remaining balance:** paying before the goods arrive gives 409; the link has the right amount; a successful payment → `paid`; paying twice → reconciliation `extra_payment`; an expired link leaves the order unchanged; not yet `paid` cannot be packed.
  - **Deadline:** the reminder is sent exactly once within the 2-day window; overdue sets the flag, does not cancel, can still pay; rerunning the job changes nothing.
  - **No cancellation of deposit-paid orders:** customers (token, account) and staff all get 409.
  - **Payment link migration:** old M3 orders still `refresh=1` and expire correctly.

## Out of Scope

- Cancelling deposit-paid orders, refunds, forfeited deposits when overdue or when the customer changes their mind, handling money when supply fails (M6). In M4, these cases are handled outside the system.
- A cart with both in-stock and pre-order goods, or pre-ordering several variants in one order (ADR 0012).
- Vouchers, including benefits for pre-orders (M5).
- Campaign-specific prices: pre-orders use the variant's selling price at order time.
- A fixed-amount deposit, or different deposits for variants in one campaign.
- Scheduling campaigns in the future; reopening closed campaigns.
- Tracking purchase orders with suppliers (supplier order numbers, documents). M4 has only the campaign's supply status.
- Changing the address, size or colour of a placed order; partial delivery of a pre-order.
- Emails when a campaign has an issue, and "notify me when in stock" for out-of-stock variants without a campaign.
- Deposit and receivables reports (M7).

## Further Notes

- The GLOSSARY has a new **Pre-orders** section: pre-order campaign, pre-order, available for pre-order, allocation, deposit, remaining balance, arrived.
- The 2026-11-14 session settled: the unit of sale is a campaign; pre-orders show only when the variant has no in-stock goods; pre-orders sit outside the cart; the price comes from the selling price; the deposit is a campaign percentage, computed on the subtotal, rounded up to 1,000, with the shipping fee in the remaining balance; each order takes allocations; every stock receipt allocates goods automatically, unit by unit, in deposit order; payment `unpaid` → `deposit_paid` → `paid`; the address and shipping fee are fixed at order time; supply status is tracked at campaign level; at most one open campaign per product; M4 does not cancel deposit-paid orders; overdue only sets a flag; the pre-order policy is a versioned policy page; guests can pre-order; the `preorder.manage` permission for owner and sales.
- The figures, confirmed unchanged (2026-11-23): a minimum deposit rate of 10%, a default of 7 days for the remaining balance, a reminder 2 days before, 1–5 units per order.
- Before launching for real, the business must publish the pre-order policy page, covering cancellation/refund terms and what happens when overdue or when supply fails, even though M4 does not automate those parts yet.
