# 03: `listAdminOrders` next to `loadAdminOrder`

**What to build:**
- The admin order list (filters, search, paging, response mapping) is a function in `orders/admin-order.ts`. The `GET /admin/orders` route keeps only query parsing and returning the result.

**Blocked by:** —

**Status:** resolved

- [x] `listAdminOrders(prisma, query: AdminOrderQuery): Promise<AdminOrderPage>` in `orders/admin-order.ts`, taking `searchWhere` along, with no helper exported.
- [x] Sort order (by order code), phone number search (`+84`, spaces, dots, dashes) and the `refund=open` filter are unchanged.
- [x] `admin-orders.test.ts`, `admin-orders-voucher.test.ts` and the whole API suite pass without changes.

Spec: "Problem Statement" 3.

**Implementation decisions (2026-11-27):**
- `listAdminOrders(db: DbClient, query)` takes a `DbClient` like `loadAdminOrder`; the body is copied verbatim from the route, with no query changes. The `GET /` route is down to two lines.
- The API suite (needs Docker) runs in CI.
