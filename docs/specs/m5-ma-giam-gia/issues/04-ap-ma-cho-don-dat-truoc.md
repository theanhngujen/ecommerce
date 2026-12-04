# 04: Applying vouchers to pre-orders

**What to build:**
- Customers type a code on the pre-order page; the deposit and remaining balance are computed on the subtotal after discount, so the discount is split proportionally between deposit and remaining balance (ADR 0012: a benefit is applied once on the order). The discount stays intact when the customer pays the remaining balance, even if the code has expired.

**Blocked by:** 03

**Status:** resolved

- [x] `POST /api/preorders/quote` accepts `voucherCode`, email, phone (optional), sharing ticket 03's voucher-check function with sale type `preorder`; returns `voucher`, the deposit and remaining balance after discount, and the values without the code. Same rate limit bucket
- [x] `POST /api/preorders` accepts `voucherCode` and the `discount` the customer saw. After locking the variant and campaign rows as in M4: lock the voucher row `FOR UPDATE`, recheck, recompute; a mismatch or an unusable code gives 409 as in ticket 03
- [x] Deposit = ((`subtotal - discount`) × rate / 100) rounded up to 1,000 VND. The check becomes `0 < deposit_amount <= subtotal - discount`. The deposit link is for the deposit after discount; the remaining balance link is for `total - deposit_amount`
- [x] The deposit received, goods arrived and remaining balance reminder emails show the voucher line when the order has a code
- [x] Customer web: the pre-order page has a voucher field like the checkout page (reusing the component), the money table shows the discount, deposit and remaining balance after discount, and the 409 dialog works as in ticket 03. The pre-order block on the order page shows the discount
- [x] HTTP tests: the deposit is computed on the subtotal after discount and rounded up to 1,000; the remaining balance is right; a code only for `standard` gives `sale_type`; a code only for `preorder` gives `sale_type` on the checkout quote; a deposit IPN for the amount after discount gives `deposit_paid`; paying the remaining balance after the code expired and was disabled still uses the captured amount

Spec: "The order model" (pre-orders), "Checkout and pre-order", "Email", "Web" sections.

**Implementation decisions (2026-11-16):**
- Migration `20261117000300_preorder_deposit_after_discount`: replaces `order_preorder_check`, changing the deposit condition to `deposit_amount <= subtotal - discount`. Other conditions unchanged.
- `depositFor(subtotal - discount, percent)`: the API and the page share this function, so the discount splits proportionally between deposit and remaining balance by itself. A pre-order has one line, so that line takes the whole discount.
- `api/src/vouchers/apply.ts` gains `toVoucherQuote(check)` and `requireVoucherAsSeen(check, seenDiscount, totalWithoutVoucher, detailsOf)`. The latter throws 409 with `details` built by the caller: checkout uses `{ lines: [], voucher }`, pre-orders `{ voucher }`. The checkout route (ticket 03) moved to these two functions. The error message changed from "trước khi đặt mua" (before checking out) to "trước khi đặt" (before ordering) so both share it.
- Pre-orders: the code is checked only after the variant, campaign, price, deposit rate and allocation are all valid, as in M4. The voucher row is locked after the variant and allocation rows. The order event `created` also records `voucherCode` and `discount`.
- Shared schemas:
  - `PreorderQuoteRequest` gains `voucherCode`, `email`, `phone` (sharing `QuoteContact` with checkout);
  - `PreorderQuote` gains `voucher`, `discount`, `depositAmountWithoutVoucher`, `totalWithoutVoucher`;
  - `PreorderRequest` gains `voucherCode`, `discount`;
  - `PreorderConflictDetails` becomes the union `{ change } | { voucher }`.
- Pre-order quotes with a code share the `voucher-check:ip` bucket with checkout.
- `voucherLines` moved to `orders/format.ts`. The deposit received, goods arrived and remaining balance reminder emails have the voucher line.
- Web: the pre-order page reuses `VoucherField` and the voucher 409 dialog from the checkout page. The money table has a discount line, with the sentence "Tiền cọc tính trên tiền hàng sau giảm…" (the deposit is computed on the subtotal after discount). `OrderView` already has the discount line from ticket 03; the deposit and remaining balance are computed by the server after discount.
- Test `api/test/preorder-voucher.test.ts` (6 tests), including the full flow: deposit for the amount after discount, the code expires then is disabled, goods arrive, the remaining balance link is exactly 1,353,000, after paying the order is `paid` and keeps the discount. Whole API suite: 54 files, 580 tests pass.
- The pre-order page has not been tried in a browser; E2E is in ticket 07.
