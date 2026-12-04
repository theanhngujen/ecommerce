# 10: Pre-orders in the admin and "Pre-orders needing attention"

**What to build:**
- Staff filter orders by kind and campaign, view campaign detail with the list of orders in deposit order, and have a "Đặt trước cần xử lý" (pre-orders needing attention) list with orders whose remaining balance is overdue and campaigns with an issue that have deposit-paid orders. The dashboard shows the number of items needing attention.

**Blocked by:** 08, 09

**Status:** resolved

- [x] The order list gains filters: order kind, campaign, "remaining balance overdue"
- [x] Campaign detail: each variant has allocations, deposits paid, awaiting deposit, arrived; the list of orders by `deposit_paid_at`, with status and arrived quantity
- [x] Order detail: a pre-order block (campaign, deposit, remaining balance, arrived quantity, deadline, overdue) and transactions by purpose
- [x] `GET` "Pre-orders needing attention" (`order.view`): overdue orders and `issue` campaigns with `deposit_paid` orders. A matching admin page
- [x] Dashboard: the number of items needing attention, shown by permission
- [x] HTTP tests: the filters; campaign detail figures match the prepared orders; the attention list includes and excludes exactly the right items; 403 without `order.view`

Spec: "Admin API", "Web" sections.

**Implementation decisions (2026-11-16):**
- No migration.
- `AdminOrderQuery` gains `kind` (`standard` / `preorder` / `all`, default `all`, so the packing queue still includes fully paid pre-orders by default), `campaignId` and `remainderOverdue` (`z.stringbool()`: `true` means the overdue flag is set, `false` means no flag).
- Campaign detail (`loadCampaign`):
  - each variant gains `deposited` (orders `deposit_paid` or `paid`), `pendingDeposit` (orders awaiting deposit), `arrived` (fully arrived orders count their full quantity, others count `reserved_quantity`). All computed with one SQL query `campaignStats` over non-cancelled orders; the campaign list uses it too;
  - gains `orders`: the campaign's non-cancelled orders, sorted by `deposit_paid_at` (orders awaiting deposit last) then order number, exactly the allocation order; each order has its status, arrived quantity, deposit time, deadline, overdue flag. Not paged (one campaign is one shipment).
  `usedAllocations` stays for the allocation locking (tickets 02, 04, 05).
- `OrderPreorder.campaignId`. The admin order page links to the campaign; the transactions table has a "Khoản" (payment) column (`PAYMENT_PURPOSE_LABELS`: paid in full / deposit / remaining balance).
- `GET /api/admin/preorder-campaigns/attention` (`order.view`, declared before `/:id`), returning `PreorderAttention`:
  - `overdueOrders`: `processing` + `deposit_paid` pre-orders still flagged overdue, sorted by deadline;
  - `issueCampaigns`: campaigns with `supply_status = issue` that still have deposit-paid orders not paid in full (including arrived orders), with the number of such orders (`depositedOrders`). At first only orders not yet arrived were counted; the 2026-11-16 review pointed out the gap with the spec's "a campaign at `issue` with deposit-paid orders", so it was fixed;
  - `total` for the dashboard.
- Web:
  - the Orders page has an order kind filter, a "Quá hạn trả phần còn lại" (remaining balance overdue) checkbox, accepts `?campaignId=` and `?remainderOverdue=true` from links, and has a "Đặt trước" label under the order number;
  - campaign detail gains three figure columns and an "Đơn theo thứ tự cọc" (orders in deposit order) table, with a link to the Orders page filtered by campaign;
  - a new page `/admin/preorders/attention`, menu entry "Đặt trước cần xử lý" (`order.view`);
  - the dashboard gains a "Đặt trước cần xử lý" count, filtered by that page's permission through `ADMIN_MENU_ITEMS` like the two existing counts.
- Tests: `api/test/preorder-admin.test.ts` (6 tests). The whole API suite (50 files, 528 tests) and web tests (12) pass.
- **Not yet viewed in a browser.** Ticket 11 (E2E) will go through these pages.
