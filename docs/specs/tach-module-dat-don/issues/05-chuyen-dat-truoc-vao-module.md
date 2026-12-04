# 05: Move pre-orders into the module

**What to build:**
- Add the `preorder` entry point and the pre-order plan to `orderPlacement`. The `POST /api/preorders` handler keeps only body parsing, the per-IP limit, building `Placer`, calling `placement.preorder` and returning 201. No more copied order creation code.

**Blocked by:** 04

**Status:** resolved

- [x] Pre-order plan (internal, not exported):
  - Checks `acceptPreorderPolicy` in step 1 and reads the pre-order policy in step 4 (503 when not published).
  - `checkPreorder({ lock: true })`, then stops at the first change in the order `discontinued`, `in_stock`, `campaign`, `price`, `deposit`, `sold_out`.
- [x] The `conflict()` and `policyUnavailable()` message tables move from `routes/preorders.ts` into the module (or a plan file next to it), unchanged word for word.
- [x] The order has only one line, and that line takes the whole discount as today.
- [x] The order has campaign and deposit columns, computed through `priceOrder` on the subtotal after discount.
- [x] The pre-order policy version is added to `policyVersions`.
- [x] The `created` event also carries `depositAmount` and `campaignId`. Payment uses the `deposit` purpose, with the deposit as the amount and the description `Đặt cọc đơn hàng #…`.
- [x] If `place-order.ts` exceeds about 250 lines, split the plans into `orders/dat-mua.ts` and `orders/dat-truoc.ts`, not exported outside `orders/`.
- [x] `preorder*.test.ts`, `checkout*.test.ts` and the whole API suite pass without changes.
- [x] Typecheck and lint clean. `pnpm smoke` and the checkout and pre-order E2E pass.

Spec: "Inside the module", "Errors" (pre-order 409) sections.

**Implementation decisions (2026-11-24):**
- `place-order.ts` reached 439 lines, so it was split into four files in `orders/`:
  - `place-order.ts` (204 lines): interface and pipeline.
  - `dat-mua.ts` and `dat-truoc.ts`: the two plans.
  - `placement-plan.ts`: the internal types `Plan`, `Claim`, `LineDraft`, `PlacementInput`.

  `place-order.ts` exports only `orderPlacement`, `PlacementDeps` and `Placer`. The other files are imported only within `orders/`.
- The 409 message table moved into `dat-truoc.ts` (`preorderConflict`). The pre-order policy's 503 message sits right in `claim`, unchanged word for word.
- `routes/checkout.ts` is down to 96 lines, `routes/preorders.ts` to 115 lines. What remains in both is the quote.
- Checks:
  - `pnpm --filter api test`: 84 files, 821 tests green.
  - Typecheck, ESLint and Prettier clean.
  - `pnpm smoke --keep` passes.
  - E2E `purchase`, `preorder`, `voucher`: 4/4 green. The machine had no Playwright Chromium, so `playwright install chromium` ran first.
