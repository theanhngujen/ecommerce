# 03: The order pricing function `priceOrder`

**What to build:**
- A pure function computing the shipping fee, total and deposit from the merchandise subtotal and the discount. The rule "the free-shipping threshold and the deposit are based on the merchandise subtotal after discount" (spec M5) is written only once. Quotes and order creation share it, so the figures customers see in a quote always match the order.

**Blocked by:** —

**Status:** resolved

- [x] `api/src/orders/price-order.ts`: `priceOrder(config, { subtotal, discount, provinceCode?, depositPercent? })` returns `{ shippingFee, total, depositAmount }`.
  - Without `provinceCode`, `shippingFee` and `total` are `null`.
  - Without `depositPercent`, `depositAmount` is `null`.
  - Uses the existing `shippingFeeFor` and `depositFor` from `@ecommerce/shared`.
- [x] `POST /api/checkout/quote` uses it for `shippingFee`, `total`, `shippingFeeWithoutVoucher` and `totalWithoutVoucher`.
- [x] `POST /api/preorders/quote` uses it instead of the local `amounts` function, including `depositAmountWithoutVoucher`.
- [x] The two `POST /` handlers use it for the order's shipping fee, total and deposit, and for the `withoutVoucher` values passed to `applyVoucherToOrder`. These handlers are replaced in tickets 04 and 05, but using it early lets the test net catch drift from here on.
- [x] Every quote, checkout, pre-order and voucher test passes without changes.

Spec: "`priceOrder`" section.

**Implementation decisions (2026-11-24):**
- `priceOrder` is generic: passing `provinceCode` as `string` types `shippingFee` and `total` as `number`; passing `string | undefined` (quotes) types them `number | null`. Likewise for the deposit with `depositPercent`. Order creation needs no `!`.
- The pre-order quote still returns every figure as `null` when there is no variant yet (`subtotal === null`), as before.
- The "no voucher" values passed to `applyVoucherToOrder` in the pre-order route are built a bit clumsily (an IIFE). Ticket 05 removes that whole block.
- `pnpm --filter api test`: 84 files, 820 tests green. Typecheck, ESLint and Prettier clean.
