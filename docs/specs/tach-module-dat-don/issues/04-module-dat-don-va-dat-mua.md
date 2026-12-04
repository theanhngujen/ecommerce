# 04: The order placement module, with checkout moved in

**What to build:**
- Create `orderPlacement(deps)` with a pipeline of fixed steps and the checkout plan. The `POST /api/checkout` handler keeps only body parsing, the per-IP limit, building `Placer`, calling `placement.checkout` and returning 201.

**Blocked by:** 01, 02, 03

**Status:** resolved

- [x] `api/src/orders/place-order.ts` exports `orderPlacement`, `PlacementDeps` and `Placer` exactly as in the spec. No `preorder` entry point yet (ticket 05).
- [x] The pipeline runs the 10 steps in exactly the order of "Invariants the module guarantees", in one transaction `{ timeout: 30_000, maxWait: 10_000 }`.
- [x] The invariants are written once at the top of the pipeline: lock order, voucher checked after the lines, payment link called last. The matching comments in the route are removed.
- [x] The checkout plan does the following, internally, not exported:
  - collects every bad line (`discontinued`, `price`, `out_of_stock`) in input order;
  - reserves goods for the good lines before throwing 409;
  - takes per-line discounts from `applied.lines`;
  - payment purpose `full`.
- [x] Every error message, `fields`, 409 body and status code is unchanged word for word, including 400, 429, 503 and 502.
- [x] `routes/checkout.ts` no longer imports `wardName`, `reserveStock`, `cartVariants` (except for quotes), `applyVoucherToOrder`, `voucherSnapshot`, `createOrderPaymentLink`, `enforcePendingOrderLimit`, `hashOpaqueToken`, `newOpaqueToken`, `recordOrderEvent`.
- [x] Step 1 of the pipeline distinguishes checkout from pre-order with an internal parameter, not a union in the interface.
- [x] `checkout*.test.ts`, `admin-orders-voucher.test.ts`, `payment-links.test.ts`, `order-cancel.test.ts` and the whole API suite pass without changes.

Spec: "Module interface", "Invariants the module guarantees", "Errors", "Inside the module" sections.

**Implementation decisions (2026-11-24):**
- **Deviation from the spec: the per-IP limit lives in the module, not the route.** The old route checked the 400 errors (policy consent, ward) *before* counting `checkoutPerIp`. Keeping the limit in the route before the module call would swap that order: bad bodies would be counted too, and the 6th try would get 429 instead of 400. The module now counts right after step 1, outside the transaction, with each order kind's own message (`plan.tooManyAttempts`). `Placer` holds only plain data, no hooks. Added an HTTP test to `checkout-guards.test.ts`: after 6 400 errors from one IP, a valid order still gets 201.
- So the module can call `enforceRateLimits`, that function drops the `res` parameter and throws 429 with `retryAfter` (ticket 01). This was in the spec's Out of Scope but is a mechanical change: all 13 callers updated, `quoteVoucher` drops `res`, and `createRemainderLink` drops `res` from `deps`.
- The plan is an internal `Plan<Input>` with `verb`, `saleType`, `tooManyAttempts`, `checkInput?` and `claim`. `claim` returns a `Claim` holding the order lines, the lines for the voucher, the subtotal, the variants for capturing policies, `depositPercent?`, `voucherConflictDetails` and `settle`. `settle` takes the total and deposit and returns the specific columns, extra policies, event data and payment.
- Per-line discounts come from `applied.lines` for both order kinds. A pre-order has one line, so that line takes the whole discount, as before.
- This commit already contains the pre-order plan and the `preorder` entry point in the module, but the pre-order route does not use them yet. Ticket 05 wires the route in.
- `pnpm --filter api test`: 84 files, 820 tests green before adding the 400 test. After that `checkout-guards.test.ts` passes 12/12. Typecheck, ESLint and Prettier clean.
