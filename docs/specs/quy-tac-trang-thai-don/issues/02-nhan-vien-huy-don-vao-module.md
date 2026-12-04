# 02: Staff order cancellation goes through the `orders/` module

**What to build:**
- The two staff cancellation routes keep only parsing, permission checks, the module call, reloading the order and the response. Writing audit inside the transaction and cancelling links after commit live in the module.

**Blocked by:** —

**Status:** resolved

- [x] The `AuditedRun` type (see the spec, "Implementation Decisions"), exported from `audit/audited.ts`.
- [x] `orders/cancel-order.ts`: `cancelOrderByStaff(deps, run, orderId, staffId)` runs `cancelInTransaction`, writes the `order.cancel` audit only when the result is `cancelled`, calls `assertCancellable`, then cancels the payment links after commit. Audit content unchanged.
- [x] `orders/cancel-paid-order.ts`: `cancelPaidOrderByStaff(deps, run, orderId, staffId, input)` wraps `cancelPaidOrder` and then cancels links after commit. `cancelPaidOrder` keeps its signature, because `preorders/unsupplied.ts` still calls it.
- [x] `routes/admin-orders.ts` no longer imports `cancelInTransaction` or `cancelPaymentLinks`. If nothing outside the module uses them, drop their exports.
- [x] `order-cancel.test.ts`, `order-cancel-paid.test.ts`, `preorder-cancel-paid.test.ts`, `admin-orders.test.ts` and the whole API suite pass without changes.

Spec: "Problem Statement" 2.

**Implementation decisions (2026-11-27):**
- `cancelPaymentLinks(deps, order)` became `cancelOrderPaymentLinks(deps, orderId)`: the function reads the links itself after commit, so `cancelOrder`, `cancelOrderByStaff` and `cancelPaidOrderByStaff` share one copy. The route no longer reads `paymentLinks` before the transaction.
- `cancelInTransaction` is no longer exported.
- The route builds `AuditedRun` and `CancelDeps` (the logger is `req.log`, as before) through two small helpers in `adminOrderRoutes`.
- The API suite (needs Docker) runs in CI.
