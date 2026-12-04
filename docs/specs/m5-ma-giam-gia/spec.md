# Spec: M5 — Vouchers

**Status:** resolved

Sources: `docs/project-overview.md` (sections 4, 5.3, 6.2, 11), the Out of Scope of spec M3 (`docs/specs/m3-mua-hang/spec.md`) and M4 (`docs/specs/m4-dat-truoc/spec.md`), and the requirements session of 2026-11-16 (28 questions, the user accepted every proposal). This is the fifth milestone in the M0 → M8 roadmap of phase 1 (launch). Related architecture decision: `docs/adr/0012-dat-truoc-nam-ngoai-gio-hang.md` (a pre-order's benefit is applied once on the order). This milestone has no new ADR.

## Problem Statement

After M4, customers can buy in-stock goods and pre-order, but the business has no way to discount for a group of customers. To run a holiday promotion, reward regular customers, or apologise for a late delivery, staff can only change prices, and a price change applies to everyone, loses track of who got a discount and cannot limit uses. Customers receiving a code on social media have nowhere to enter it.

## Solution

Sales staff create a **voucher** (for example `TET2027`): a fixed amount off or a percentage with a maximum discount, with a validity period, a minimum order, a scope (everything, by brand or by category), ways of selling (in-stock, pre-order or both), total uses and uses per customer. Customers type the code on the checkout or pre-order page and immediately see the discount and the new total, or the reason the code cannot be used. At confirmation the system rechecks every condition. If the code has just expired, the customer is told and chooses whether to continue without it or stop.

The discount applies only to the merchandise subtotal, not the shipping fee, and is captured on the order. For pre-orders, the deposit is computed on the subtotal after discount, so the discount is split proportionally between the deposit and the remaining balance. Each order takes a **redemption** from the moment it is created, and gives it back if the order is cancelled before payment.

This milestone **does not yet handle voucher benefits when cancelling or refunding a paid order** (M6).

## User Stories

### Customers

1. As a customer, I want to type a voucher on the checkout page, to get a discount on an in-stock order.
2. As a customer, I want to type a voucher on the pre-order page, to get a discount on a pre-order.
3. As a customer, I want codes to be case-insensitive, so I am not rejected for the wrong case.
4. As a customer, after applying a code I want to see the discount, the shipping fee (which may change because the free-shipping threshold uses the subtotal after discount) and the new total, to know what I pay.
5. As a customer, when a code cannot be used, I want to see the exact reason (does not exist, not started, expired, used up, I already used it, below the minimum order, does not apply to this product or way of selling), to know what to do.
6. As a customer, I want to remove an applied code, to order without it.
7. As a customer, when the code expires just as I click confirm, I want to be told along with the total without the code, and choose whether to continue or stop, so the system never charges something different from what I saw.
8. As a pre-order customer, I want to see the deposit and remaining balance computed from the subtotal after discount, to know how the discount is split.
9. As a customer, I want to see the voucher line and the discount in the confirmation email and on the order page.
10. As a pre-order customer, I want the discount to stay intact when I pay the remaining balance, even if the code expired long ago.
11. As a customer, if I cancel an unpaid order or let it expire, I want to be able to use the code again for my next order.

### Sales staff

12. As sales staff, I want to create codes for a fixed amount off or a percentage with a maximum, to run promotions.
13. As sales staff, I want to set start and end times for a code, so promotions start and end by themselves.
14. As sales staff, I want to set a minimum order, so only large enough orders get the discount.
15. As sales staff, I want to limit a code by brand or category, so the promotion applies only to the goods I want to push.
16. As sales staff, I want to choose whether a code applies to in-stock, pre-order or both.
17. As sales staff, I want to set total uses and uses per customer, to cap the promotion's cost; a total of 1 use makes an apology code for one customer.
18. As sales staff, I want the system to block discounts above 50%, so we do not accidentally break promotion regulations.
19. As sales staff, I want to see the list of codes with uses so far over total uses and status (upcoming, running, expired, disabled).
20. As sales staff, I want to see a code's detail with the list of orders that used it.
21. As sales staff, I want to disable a code immediately, to stop a leaked or abused promotion, without affecting orders already placed.
22. As sales staff, I want to extend the end time or raise the total uses of a running code.
23. As sales staff, I want the main conditions locked once a code has been redeemed, so earlier and later customers are treated alike.

### Accountant, business owner

24. As staff, I want to filter the order list by voucher.
25. As the accountant, I want order detail to show the code, the discount and the subtotal after discount, to issue the right invoice.
26. As the accountant, when restoring an order from the Needs reconciliation list, I want the order to keep the discount the customer received, even if the code is used up.
27. As the business owner, I want every create, edit and disable action on codes in the audit log.
28. As the business owner, I want only the owner and sales staff to create or edit codes.

## Implementation Decisions

### Vouchers

- The voucher table: code (letters and digits, 4–20 characters, stored uppercase, unique across the system including disabled codes), internal description, kind (`fixed`, `percent`), value (VND for `fixed`; an integer 1–50 for `percent`), maximum discount (VND, required for `percent`, absent for `fixed`), minimum order (VND, default 0), start time, end time (required, after the start), ways of selling (`standard`, `preorder` or both), total uses (empty means unlimited), uses per customer (≥ 1, default 1), disabled time (`disabled_at`, may be empty), creator, creation time.
- Scope: two optional join tables, the code's list of brands and list of categories. Both empty means everything. An order line is **in scope** when its product's brand is in the brand list (if any) **and** its product's category is in the category list or a descendant of one (if any).
- A code is **running** when not disabled and now lies in [start, end). Status shown to staff: upcoming, running, expired, disabled. Codes are never deleted, only disabled. A disabled code cannot be re-enabled; to keep going, create another code.
- Editing a code: with no redemptions yet, every field except the code string is editable. With at least one redemption, only the description, end time, total uses (not below the number used, 409 if lower) and disabling. Other fields return 409.
- **Uses so far** of a code is the number of non-`cancelled` orders with that code. **A customer's uses** is the number of such orders with a matching email (lowercase) **or** matching phone number. Both are computed when needed, with no stored counter, like M4's allocations.

### Computing the discount

Given a list of order lines (in-stock) or one line (pre-order), a pure function computes:

1. **In-scope subtotal** = the sum of (price × quantity) of in-scope lines. Zero gives the reason `not_applicable`.
2. In-scope subtotal < minimum order gives the reason `below_minimum` (with the shortfall).
3. The discount: `fixed` is the value; `percent` is in-scope subtotal × rate / 100, **rounded down to 1,000 VND**, then the min with the maximum discount.
4. Cap: discount ≤ **50%** of the in-scope subtotal (rounded down to 1,000 VND). A `fixed` value above the cap still applies, but only up to the cap.
5. Split across in-scope lines in proportion to each line's amount, rounded down to the dong; the remainder goes to the line with the largest amount (ties go to the first line).

This function is tested on its own as a deep module: in go the lines, the code and the loaded scope; out come the discount and per-line discounts, or a reason.

### The order model

- Orders gain: the voucher id (may be empty), the code string, kind, value and maximum of the code at order time, and the **discount** (`discount`, VND, default 0). Checks: `0 <= discount <= subtotal`, and `total = subtotal - discount + shipping_fee` (replacing the old check `total = subtotal + shipping_fee`). The migration sets `discount = 0` for old orders.
- Order lines gain a **line discount** (`discount`, default 0). The line discounts must sum to the order's discount; checked at the application layer when creating the order and in tests.
- These values are captured at order creation and never change, even if the code is edited or disabled.
- **Shipping fee:** the free-shipping threshold is compared with `subtotal - discount`.
- **Pre-orders:** deposit = ((`subtotal - discount`) × rate / 100) rounded up to 1,000 VND. Check `0 < deposit_amount <= subtotal - discount`. Remaining balance = `total - deposit_amount` as in M4.

### Checkout and pre-order

- `POST /api/checkout/quote` and `POST /api/preorders/quote` also accept `voucherCode` (optional), plus email and phone (optional, to check uses per customer). They also return `voucher`: either `{ applied: true, code, discount, lines }` when it applies, or `{ applied: false, code, reason, shortfall? }` when it does not (`shortfall` is the merchandise amount missing to reach the minimum order). A discount that rounds to 0 counts as not applicable (`not_applicable`), so the order does not take a use without getting a discount. Quotes always return the total **without the code** and the total **with the code** (if it applies), so the page can show both. Uses per customer are checked only when an email or phone is given. Writes nothing.
- Reasons: `not_found`, `not_started`, `expired`, `disabled` (shown to customers as expired), `exhausted`, `customer_limit`, `below_minimum`, `not_applicable`, `sale_type`; at order time also `changed` (the discount differs from what the customer saw). The pre-order 409 also carries the deposit without the code (`depositAmountWithoutVoucher`).
- `POST /api/checkout` and `POST /api/preorders` also accept `voucherCode` and the `discount` the customer saw. In the order creation transaction, **after** locking variants (and campaign rows) as in M3/M4:
  1. lock the voucher row `FOR UPDATE` (two customers cannot both take the last use);
  2. check every condition and recompute the discount;
  3. if the code is no longer usable, or the discount differs from what the customer saw, return 409 with `details` holding the reason, the new discount (if any) and the total without the code; write nothing;
  4. create the order with the captured discount; the payment link's amount is the `total` (in-stock) or the deposit (pre-order), computed after the discount.
- Price changes during checkout (the M3/M4 409) work as before; re-quoting on the page recomputes the discount.
- Rate limit: quotes with a `voucherCode` use an extra per-IP bucket, 10 per minute (`http/rate-limit.ts`); beyond that, 429. Codes are checked only through the two quote endpoints, with no dedicated endpoint.

### Cancellation, expiry, reconciliation

- Cancelling or expiring an unpaid order (M3/M4): nothing extra. The use frees itself because the order is `cancelled`.
- Restoring an order from the Needs reconciliation list (`restoreOrder`): the order keeps its captured discount, **with no recheck of the code** (validity, disabled, total uses, uses per customer). If restoring pushes uses beyond the total, the order event and the audit log record `voucher_over_limit`.
- IPN amount matching uses the `total` or the deposit and remaining balance computed after the discount; no new branch.

### Permissions

- A new permission `voucher.manage` (owner, sales): create, edit, disable codes.
- Viewing the code list and detail: `voucher.manage` or `order.view` (so the accountant can view).
- Every write goes through `audited()`: `voucher.create`, `voucher.update` (before and after), `voucher.disable`.

### Admin API

- Codes: list (filter by status, search by code, `PageQuery` paging, with uses so far), detail (with scope and the paged list of orders that used it), create, edit, disable.
- The order list gains a filter by voucher.
- Order detail also returns the code, the discount, the subtotal after discount and the per-line discounts.

### Email

The existing emails (payment received, deposit received, goods arrived, remaining balance reminder) also show the voucher line and the discount when the order has a code. No new emails.

### Web

- Customers: the checkout and pre-order pages have a "Mã giảm giá" (voucher) field with Apply and Remove buttons; the reason shows when a code cannot be used; the money table gains a line "Mã giảm giá `XXX` −amount", and the shipping fee and total update accordingly; when confirmation gets a voucher 409, a dialog shows the reason, the total without the code, and two buttons "Đặt không dùng mã" (order without the code) and "Quay lại" (go back). The order page (token and account) shows the voucher line. The cart has no code field. There is no page listing codes.
- Admin: a Vouchers section (list, a create/edit form with fields locked once redeemed, detail with the orders that used it, a disable button). The form's brand and category pickers reuse existing pickers. Order detail shows the code and the discount. The order list has a filter by code. The menu declares permissions through `ADMIN_MENU_ITEMS`. The packing slip does not change.
- `scripts/demo-seed.ts`: when run locally, also creates a running sample code (for example `DEMO10`: 10% off, at most 500,000, both ways of selling). No code is created when seeding a deployment.

## Testing Decisions

- Tests check external behaviour through HTTP as in M3/M4, on a real Postgres, with an in-memory fake payment gateway and jobs called directly with a future `now`. The discount function alone has its own unit tests, being pure logic with many branches. Prior art: `checkout.test.ts`, `preorders.test.ts`, `preorder-deposit.test.ts`, `reconciliation.test.ts`, `shipping-fee.test.ts`, `rate-limit.test.ts`.
- E2E: staff create a code → the customer applies it on the checkout page and sees the new total → simulated payment → the order page shows the discount. Plus a pre-order flow with a code, checking the deposit and remaining balance.
- Behaviours that must be tested:
  - **Discount computation:** `fixed` and `percent`; rounding down to 1,000; the maximum; the 50% cap including a large `fixed`; the minimum order on the in-scope subtotal; scope by brand, by category including descendants, and both; no line in scope; the per-line split sums exactly to the discount, the remainder on the largest line.
  - **Code administration:** create, edit, disable; a duplicate code (different case) gives 409; a rate > 50 or a missing maximum gives 400; editing a locked field after redemptions gives 409; lowering total uses below the number used gives 409; without `voucher.manage`, 403; `order.view` can view but not edit; the audit log has before and after.
  - **Quotes:** each reason is returned correctly; uses per customer are checked only with an email or phone; the shipping fee changes when the subtotal after discount drops below the free-shipping threshold; more than 10 per minute gives 429.
  - **Order creation:** the order and its lines capture the right discount; the `total` and link amount are right; expired, disabled, used-up, already-used-by-customer and changed-discount codes all give 409 with `details` and write nothing; several customers racing for the last use concurrently give exactly one order with the code; uses per customer are recognised by email in a different case and by phone.
  - **Pre-orders:** the deposit is computed on the subtotal after discount, rounded up to 1,000; the remaining balance is right; a code limited to `standard` gives `sale_type`; paying the remaining balance after the code expired keeps the discount.
  - **Uses:** cancelling and expiring unpaid orders free the use; a repeated IPN changes neither uses nor the discount.
  - **Reconciliation:** restoring an order when the code is used up succeeds, keeps the discount, with `voucher_over_limit` in the audit.
  - **Migration:** old orders have `discount = 0` and still satisfy the new check.

## Out of Scope

- Voucher benefits when cancelling or refunding a paid order, including giving back the use and the refund amount (M6).
- Automatic promotions without a code; per-product discounts shown on product pages.
- Free-shipping codes, or discounts on the shipping fee.
- Several codes on one order, stacking codes.
- Individual codes generated in bulk per customer; sending codes by email.
- Scope by individual product or variant, and exclusion lists.
- Codes only for account holders, for new customers, or by customer tier.
- A page listing codes for customers; entering codes in the cart.
- Re-enabling disabled codes; deleting codes.
- Combining with loyalty points (phase 2). Voucher effectiveness reports (M7).

## Further Notes

- The GLOSSARY has new entries **Voucher** and **Redemption**; the **Order** definition adds the voucher used; the **Deposit** is computed on the subtotal after discount.
- The 2026-11-16 session settled: only codes customers type, called vouchers; a fixed amount off or a percentage with a maximum; discounts only on merchandise; one code per order; shared codes with total uses and uses per customer; applying to in-stock and pre-orders per configuration; a 50% cap; the `voucher.manage` permission for owner and sales; scope by brand, category; the free-shipping threshold computed after discount; a pre-order's discount split proportionally between deposit and remaining balance; uses taken at order creation, given back on cancellation before payment; customers recognised by email or phone; captured on the order, with conditions locked once redeemed; 409 when the code becomes invalid at confirmation; codes of 4–20 characters, case-insensitive, with no listing page; a limit of 10 code checks per minute per IP; restored orders keep the discount even beyond the use limit; no new ADR needed.
- **Confirmed (2026-11-23, the user deciding for the business owner): keep the figures and content below as they are.**
  1. The 50% discount cap under Decree 81/2018, and whether voucher programmes must be notified to the Department of Industry and Trade.
  2. The free-shipping threshold computed on the subtotal after discount.
  3. How a pre-order's discount is split between the deposit and the remaining balance; this must be written into the pre-order policy page.
- Provisional figures: codes of 4–20 characters, 10 code checks per minute per IP, 1 use per customer by default.
