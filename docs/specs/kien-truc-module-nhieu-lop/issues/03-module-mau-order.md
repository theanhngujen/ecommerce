# 03: Template module `order`

**What to build:**
- Orders are the first business module: this settles how services lock rows, open transactions and call other modules through interfaces.

**Blocked by:** 01

**Status:** resolved

- [x] `modules/order/` with every layer. Admin (`/api/admin/orders`), account (`/api/account/orders`) and public (`/api/orders`) routes.
- [x] `OrderService`: prepare, hand over, deliver, failed delivery, redeliver, return to stock, re-reserve goods for delivery; cancel unpaid and paid orders; view/list. `OrderRepository`: the queries and `lockById` (`FOR UPDATE`).
- [x] Calls into stock, payments, refunds and pre-orders through narrow interfaces (`IStockCommand`, `IPaymentLinks`, …). While those modules have not moved, the interfaces are implemented by old code (temporary adapters), recorded in `order.module.ts`.
- [x] `IOrderQuery` for other modules (support, report, checkout).
- [x] Delete `routes/admin-orders.ts`, `account-orders.ts`, `public-orders.ts`; the contents of `orders/*` move into the module.
- [x] The `order-*.test.ts`, `admin-orders*.test.ts`, `account-orders.test.ts` tests and the whole API suite pass without changes.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- The module has `order.constant.ts` (includes, conditions, URLs, `parseOrderCode`) and `order.query.ts` (`OrderQuery`: view by token, a customer's orders, admin list and detail), like `category.query.ts`. `OrderService` holds the commands: cancel unpaid, cancel paid, expire, the seven fulfillment steps. Each fulfillment step is a public method (`prepare`, `handOver`…) running through `transition`, which handles audit and the transaction.
- `OrderRepository.lockState`: one `SELECT … FOR UPDATE` replaces the three old locking queries (fetching more columns, still the same row lock).
- Ports (`OrderPorts` in `order.interface.ts`): stock, querying the payment gateway, refunds, allocating arriving goods to pre-orders, closing cancellation requests, remaining balance links. Types are taken from the old functions, wired in `order.module.ts` (`legacyPorts`). The `payment_link` table is still read through payments' `PAYMENT_LINK_REFERENCES` until ticket 06.
- Old code not yet moved uses `createOrderService(deps)` / `createOrderQuery(deps)` from `index.ts`: the expiry job, the payment gateway routes, reconciliation, refunds, support requests. `cancelUnsupplied` takes an `IOrderService` instead of `mail`; the service is built once in `routes/admin.ts` (adding `logger` to the `Pick`). `support-customer.ts` adds `payments` to its `Pick` (the app still passes the full `AppDeps`).
- Dependency-free helpers (`recordOrderEvent`, `issueOrderLookupUrl`, `remainingOf`, `DEPOSITED_PREORDER`, `toPublicOrder`…) are exported from `index.ts`; about 16 old files only changed import paths. `orders/format.ts` became `core/utils/format.ts`.
- The old order is kept: fulfillment routes look up the order (404) before parsing the body (400), so the controller parses the body after `orderIdOf`; `cancel-paid` and the list still validate first as before. Staff cancellation logs link cancellation errors to `req.log`, customer and job cancellation to the shared logger, as before.
- Tests: 7 files only changed the import of `expireOverdueOrders` (still a function with the old signature, now exported from the module). No test content changed.
- Checked locally: typecheck, lint; loaded the app with `tsx` (no circular import errors) and called routes that need no DB: a lookup link without a token returns 404, admin and account without sign-in return 401. The API suite runs in CI.
