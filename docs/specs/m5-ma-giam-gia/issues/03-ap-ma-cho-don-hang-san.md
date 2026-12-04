# 03: Applying vouchers to in-stock orders

**What to build:**
- Customers type a code on the checkout page and see the discount, shipping fee and new total, or the reason the code cannot be used; on confirmation the order is created with the captured discount and a payment link for the amount after discount. If the code has just stopped being valid at confirmation, the customer is told and chooses whether to continue without it or stop.

**Blocked by:** 01, 02

**Status:** resolved

- [x] Migration: `order` gains the code string, kind, value and maximum at order time, and `discount` (default 0); `order_line` gains `discount` (default 0). The check becomes `total = subtotal - discount + shipping_fee`, plus `0 <= discount <= subtotal`. Old orders satisfy the new check
- [x] One voucher-check function shared by quotes and order creation: loads the voucher by string (case-insensitive), checks `not_found`, `disabled`, `not_started`, `expired`, `sale_type`, `exhausted`, `customer_limit` (only with an email or phone), then calls ticket 01's discount function
- [x] Shipping fee: the free-shipping threshold is compared with `subtotal - discount`
- [x] `POST /api/checkout/quote` accepts `voucherCode`, email, phone (optional); returns `voucher` (applicable: code, discount, per line; not applicable: code, reason, `details`) along with the total without and with the code. Writes nothing
- [x] Quotes with a `voucherCode` use an extra per-IP rate limit bucket, 10 per minute (`http/rate-limit.ts`); beyond that, 429
- [x] `POST /api/checkout` accepts `voucherCode` and the `discount` the customer saw. In the transaction, after locking variants as in M3: lock the voucher row `FOR UPDATE`, recheck everything, recompute. If the code is no longer usable, or the discount differs from what the customer saw, 409 with `details` holding the reason, the new discount (if any) and the total without the code; nothing is written. Otherwise the discount is captured on the order and its lines; the payment link is for the `total` after discount
- [x] The payment received email and the order page (token and account) show the line "Mã giảm giá `XXX` −amount" (voucher) when the order has a code
- [x] Customer web: the checkout page has a "Mã giảm giá" field with Apply and Remove buttons, shows a Vietnamese reason for each error code, and the money table gains a discount line and updates the shipping fee and total. A voucher 409 opens a dialog with the reason, the total without the code, and two buttons "Đặt không dùng mã" (order without the code) and "Quay lại" (go back). The cart has no code field
- [x] HTTP tests: each reason returned correctly by the quote; uses per customer checked only with an email or phone; the shipping fee changes when the subtotal after discount drops below the threshold; 429 when over the rate; the order and its lines capture the right discount; the `total` and link amount are right; expired, disabled, used-up, already-used-by-customer and mismatched discount all give 409 and write nothing; several customers racing for the last use concurrently give exactly one order with the code; uses per customer recognised by email in a different case and by phone; cancelling and expiring unpaid orders free the use; a repeated IPN changes neither redemptions nor the discount

Spec: "The order model", "Checkout and pre-order", "Cancellation, expiry, reconciliation", "Email", "Web" sections.

**Implementation decisions (2026-11-16):**
- Migration `20261117000200_order_discount`:
  - `order`: `voucher_code`, `voucher_kind`, `voucher_amount`, `voucher_percent`, `voucher_max_discount`, `discount` (default 0);
  - `order_line.discount` (default 0, check `0 <= discount <= price * quantity`);
  - replaces `order_money_check` with `total = subtotal - discount + shipping_fee` and `0 <= discount <= subtotal`;
  - `order_voucher_check`: with no code, no captured field and `discount = 0`; with a code, every captured field for its kind.
- `api/src/vouchers/apply.ts`: `checkVoucher(db, code, { saleType, lines, customer, lock })` shared by quotes and order creation. Check order: `not_found`, `disabled`, `not_started`, `expired`, `sale_type`, `exhausted`, `customer_limit` (only with an email or phone), then the discount function (`below_minimum` with `shortfall`, `not_applicable`). Ancestor categories are read from the whole `category` table once. `lock` locks the voucher row `FOR UPDATE` after the variants are locked. `voucherSnapshot` returns the columns captured on the order. Brand and category come from the published snapshot.
- Shared schemas:
  - `VoucherReason` gains `changed` for when the discount differs from what the customer saw;
  - `VoucherCodeInput` accepts any string of 1–40 characters: a malformed code returns `not_found`, not a form error;
  - `VoucherQuote` is split by `applied`; `VoucherConflict`;
  - `CheckoutQuoteRequest` gains `voucherCode`, `email`, `phone`. A malformed email or phone uses `.catch(undefined)`, that is, treated as not entered;
  - `CheckoutQuote` gains `voucher`, `discount`, `shippingFeeWithoutVoucher`, `totalWithoutVoucher`;
  - `CheckoutRequest` gains `voucherCode`, `discount` (default 0);
  - `CheckoutConflictDetails` gains `voucher` (optional);
  - `PublicOrder` gains `voucherCode`, `discount`.
- Checkout: the code is checked only once every line is valid. Invalid lines give the per-line 409 as in M3, with no `voucher`. When the code has a problem, the 409 returns `lines: []` and `voucher: { code, reason, discount, shortfall?, totalWithoutVoucher }`. The order event `created` also records `voucherCode` and `discount`.
- Rate limit `voucher-check:ip`: 10 per minute, counting only quotes with a `voucherCode`. Checkout still uses M3's `checkout:ip` limit, so tests must be split up to stay under 5 checkouts per hour.
- The "payment received" email has the line `Mã giảm giá CODE: -x ₫` through `voucherLines(order)`. Ticket 04 reuses this function for the pre-order emails.
- Web:
  - component `VoucherField` (code input, Apply / Remove buttons, reason). It does not use `<form>` because the field sits inside the checkout form; Enter applies the code;
  - `utils/voucherReasons.ts` holds the customer-facing error messages;
  - `dat-mua.vue` keeps `voucherCode` and sends it with every quote, along with the email and phone being typed. The money table has a discount line. The "Mua thêm … để miễn phí giao" (buy … more for free shipping) line uses the subtotal after discount;
  - the voucher 409 dialog has "Đặt không dùng mã" (remove the code, re-quote, place again) and "Quay lại". For `changed` there is only "Quay lại", since the new quote already shows the new discount;
  - `OrderView` has a voucher line.
- Test `api/test/checkout-voucher.test.ts` (14 tests). `vouchers-admin.test.ts` (ticket 02) now builds orders with codes through a real quote and checkout, since the new check no longer allows attaching codes with `prisma`. The test calling `customerRedemptions` directly was dropped, since uses per customer are now tested over HTTP.
- The checkout page has not been tried in a browser; E2E is in ticket 07.
