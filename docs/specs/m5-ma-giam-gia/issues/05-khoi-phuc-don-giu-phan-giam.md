# 05: Restoring an order from reconciliation keeps the discount

**What to build:**
- When the accountant restores a cancelled or expired order from the Needs reconciliation list, the order keeps its captured discount and the code is not rechecked, since the customer paid exactly the amount on the order. If this pushes the code beyond its total uses, it is recorded so the business owner can see it.

**Blocked by:** 03

**Status:** resolved

- [x] `restoreOrder` does not check the code's validity period, disabled state, total uses or uses per customer; the order keeps its captured `discount`, `total` and deposit
- [x] If after restoring the redemptions exceed the code's total uses, the order event and the `reconciliation.restore` audit record `voucher_over_limit` with the code, the number used and the total uses
- [x] The admin order detail page shows this event readably (using the existing order event display)
- [x] HTTP tests: restoring an in-stock order with a code when the code is used up → succeeds, discount kept, with `voucher_over_limit`; restoring when the code has uses left → no `voucher_over_limit`; restoring a pre-order with a code (amount received equals the deposit after discount) → `deposit_paid`

Spec: "Cancellation, expiry, reconciliation" section.

**Implementation decisions (2026-11-16):**
- `restoreOrder` never touched the code: the discount, total and deposit already sit on the order, so they stay. Only `voucherOverLimitOf(tx, order)` is added: if the order has a code, the code has total uses, and redemptions (counted after the order became `processing`) exceed total uses, it returns `{ code, used, totalLimit }`.
- This is written to `data.voucherOverLimit` of the `restored` event and to `after.voucherOverLimit` of the `reconciliation.restore` audit; when not exceeded the key is absent. Only total uses are considered; uses per customer are not recorded.
- The voucher row is not locked on restore: the information is only recorded, it blocks nothing.
- Web: the action history on admin order detail shows "Mã X vượt tổng lượt: đã dùng a/b" (code X over its total uses: used a/b) under the line "Khôi phục đơn sau đối soát" (order restored after reconciliation).
- Test `api/test/reconciliation-voucher.test.ts` (3 tests). Incoming money is simulated with the in-memory fake gateway, through a `refresh=1` query; the gateway order id of an in-stock order is the order number, and of a deposit link `<number>-deposit-1`.
