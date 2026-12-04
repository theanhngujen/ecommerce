# Spec: Consolidate order state rules and staff order cancellation

**Status:** resolved

Source: the backend architecture review of 2026-11-26 (`/codebase-design`), after evaluating "split into all 6 layers", "strict OOP" and "separate the state machine from `fulfill-order.ts`" and shelving all three. This is a refactor: no API contract change, no migration, no new ADR. There is one small behaviour change on the web, recorded in ticket 01.

## Problem Statement

**1. Order state conditions are copied in several places, and the copies have drifted apart.**

| Condition | API copy | Web copy |
|---|---|---|
| A paid order can be cancelled (M6a) | `orders/cancel-paid-order.ts:48-55` | `pages/admin/orders/[code].vue:21-33` (full copy); `pages/admin/support/[code].vue:103` (`canRequestCancel(order) \|\| fulfillmentStatus === 'returned'`) |
| Fully delivered (`completed` + `delivered`) | `support/support.ts:304` | `pages/admin/support/new.vue:47`, `pages/don-hang/[code].vue:156`, `pages/tai-khoan/don-hang/[code].vue:85` |
| Customer requests cancellation (M6b) | `canRequestCancel` in `shared/src/orders.ts:381`, called by both API and web. **This is the pattern to follow.** | |

The copy on the support request page does not check `status` or `paymentStatus` when the order is `returned`. Cancelling does not change `fulfillmentStatus`, so for a cancelled order still at `returned` this page still opens the cancel form, and the API returns 409 when staff submit. A rare bug, but it shows the risk: change a rule in the API, forget the web, and no test catches it.

**2. The order of steps when staff cancel an order lives in the route.** Customer cancellation and the expiry job call `cancelOrder`, which cancels the payment links itself after commit. The staff route (`routes/admin-orders.ts:125-160`) orders the steps itself: `cancelInTransaction`, write audit, `assertCancellable`, `cancelPaymentLinks`. The paid-order cancellation route also calls `cancelPaymentLinks` itself. So the rule "cancel links after commit" has three copies.

**3. The admin order list builds its query inside the route.** `GET /admin/orders` builds the `where` from 9 filters and maps it to `AdminOrderPage` (`routes/admin-orders.ts:72-119`), while order detail already lives in the module (`loadAdminOrder`).

**4. `adminRoutes` takes five positional parameters** (`routes/admin.ts:37`), while other routers take `deps`.

## Solution

| # | Change | Where |
|---|---|---|
| 01 | Add `canCancelPaid` and `isDelivered` to `shared/src/orders.ts` following the `canRequestCancel` pattern; API and web both call them | shared, api, web |
| 02 | Move staff cancellation (unpaid and paid) into `orders/`; the module writes audit inside the transaction and cancels links after commit | api |
| 03 | `listAdminOrders(prisma, query)` next to `loadAdminOrder` | api |
| 04 | `adminRoutes(deps)` takes one object like other routers | api |

## Implementation Decisions

- **The shared conditions take exactly three fields** `{ status, paymentStatus, fulfillmentStatus }`, like `canRequestCancel`, so they work both on a row just locked with `FOR UPDATE` and on a response object on the web.
- **In the API, the condition runs after locking**, keeping the rule "never check first and write afterwards" (CODING_STANDARDS). The branch-specific error messages (unpaid means use the normal cancel button; `failed` means the returned goods must be received first) stay in the API: the API checks each branch to choose the message, but the overall condition must match the shared function. A test in ticket 01 pins that.
- **The audited transaction is passed to the module as a run function**, not as `req`:
  ```ts
  type AuditedRun = <T>(fn: (tx: Prisma.TransactionClient, audit: Audit) => Promise<T>) => Promise<T>
  // route: const run: AuditedRun = (fn) => audited(prisma, req, fn)
  ```
  The module decides whether to call audit (no change, no record), then cancels links itself after `run` returns.
- Error messages, `fields`, status codes and audit content stay word for word. Lock order stays.
- Comments in short English (CODING_STANDARDS).

## Testing Decisions

- The existing HTTP suite is the safety net: `order-cancel.test.ts`, `order-cancel-paid.test.ts`, `preorder-cancel-paid.test.ts`, `admin-orders.test.ts`, `support-cancel.test.ts`, `support-returns.test.ts` and the whole API suite. They must pass without changing existing tests.
- Ticket 01 adds pure-function tests in `shared` for `canCancelPaid` and `isDelivered`: the web conditions have no HTTP path to test, and the pure functions are the only place that pins web and API to one rule.
- Each ticket runs `pnpm --filter api test`, `pnpm typecheck`, `pnpm lint`; ticket 01 also runs `pnpm smoke`.

## Out of Scope

- Moving `routes/*.ts` into domain folders (for example `orders/routes/`). Worth doing, but a large file move; do it separately when no branch is open.
- Repositories, service classes, a DI container, full OOP: evaluated and shelved on 2026-11-26. Prisma plus functions taking `tx` already is the data access layer. A wrapper layer would have to expose `tx` and the lock order, so it would only pass calls through.
- A state machine table for `fulfill-order.ts`: each transition already declares its source and target states, and the rest differs per step.
- `FulfillmentPanel.vue` chooses buttons per fulfillment status. Each status maps to one button, so drift is unlikely; left as is.

## Further Notes

- Four independent tickets. Suggested order: 01 → 02 → 03 → 04.
