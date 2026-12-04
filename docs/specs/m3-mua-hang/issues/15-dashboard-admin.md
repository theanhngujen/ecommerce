# 15: Admin dashboard for orders

**What to build:**
- The admin dashboard shows the number of orders awaiting picking and the number of items needing reconciliation. Each number shows only to people with permission for the matching page; clicking leads to the pre-filtered list.

**Blocked by:** 07 (Orders in the admin), 10 (Reconciliation)

**Status:** resolved

- [x] Get the two counts with a dedicated API, or with the list API using a small `pageSize` and reading the total. Pick one and record it in the decisions
- [x] `web/app/pages/admin/index.vue` filters by the permissions taken from `ADMIN_MENU_ITEMS` (CODING_STANDARDS "Web"), not declaring permissions again locally
- [x] HTTP tests for the counts, and 403 without permission

**Implementation decisions (2026-11-02):**
- Chose to reuse the list APIs, adding no endpoint: `GET /api/admin/orders?pageSize=1` (defaulting to the picking queue `processing` / `paid` / `not_prepared`, ticket 07) and `GET /api/admin/reconciliation?pageSize=1` (defaulting to `open`, ticket 10), reading `total`. Both need `order.view`. No new permission, no migration.
- `web/app/pages/admin/index.vue`: a function `canOpen(to)` reads permissions from `ADMIN_MENU_ITEMS`, shared by the shortcuts and the two count cards (`ORDER_COUNTS`). The cards link to `/admin/orders` and `/admin/reconciliation`; both pages already filter correctly by default so the links carry no query. `data-testid`: `dashboard-to-pick`, `dashboard-reconciliation`. The older dashboard parts (products, brands, audit) keep their old permission checks.
- Tests: `api/test/admin-dashboard.test.ts` (2 tests): counts with the sales role; 403 `FORBIDDEN` for both APIs. Since every role has `order.view`, the 403 test uses a staff member stripped of every role (setting `roles = []` through Prisma, since the staff creation API requires at least one role).
- Smoke unchanged (admin SPA page). The page has not been viewed in a browser (ticket 14).
