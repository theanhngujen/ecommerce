# 01: Shared order state conditions in `shared`

**What to build:**
- `canCancelPaid` and `isDelivered` in `shared/src/orders.ts`. API and web both call them, with no hand-written copies anywhere else.

**Blocked by:** —

**Status:** resolved

- [x] `canCancelPaid(order)`: `status === 'processing'`, `paymentStatus` is `paid` or `deposit_paid`, `fulfillmentStatus` is `not_prepared`, `preparing` or `returned`. Matches the overall condition of `cancel-paid-order.ts:48-55`.
- [x] `isDelivered(order)`: `status === 'completed'` and `fulfillmentStatus === 'delivered'`.
- [x] API: `cancel-paid-order.ts` and `support/support.ts:304` use these two functions after `FOR UPDATE`. `cancel-paid-order.ts` keeps its two existing error messages, checked per branch when `canCancelPaid` returns `false`.
- [x] Web: `pages/admin/orders/[code].vue`, `pages/admin/support/[code].vue`, `pages/admin/support/new.vue`, `pages/don-hang/[code].vue`, `pages/tai-khoan/don-hang/[code].vue` call the shared functions instead of hand-written conditions.
- [x] Pure-function tests in `shared` for both functions, covering each branch (every fulfillment status, a cancelled order still at `returned`).
- [x] The API suite passes without changes; `pnpm smoke` passes.

**Behaviour change (web):** on the support request page (`admin/support/[code].vue`), a cancelled order still at `returned` no longer opens the cancel form, and shows the existing "Đơn không còn hủy được…" message instead. Previously the form opened and the API returned 409.

Spec: "Problem Statement" 1.

**Implementation decisions (2026-11-27):**
- `shared` has no test runner, so the pure-function tests live in `api/test/order-state-rules.test.ts` (like `chat-intent.test.ts`), importing from `@ecommerce/shared`. 10 tests, covering every fulfillment status.
- In the two admin pages, the function is imported as `orderCanCancelPaid`, because the order page already has a `computed` named `canCancelPaid` used in the template.
- `cancel-paid-order.ts`: the overall condition is `canCancelPaid`; when false, only one check, "processing and paid", remains to pick one of the two existing messages.
- The API suite (needs Docker) runs in CI.
