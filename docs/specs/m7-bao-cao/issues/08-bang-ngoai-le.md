# 08: The exceptions panel on the admin home page

**What to build:** A "Cần xử lý" (needs action) block on `/admin` for people with `report.view`. Six items:
- needs reconciliation;
- refunds stuck for more than 3 days;
- remaining balance overdue;
- late pre-orders;
- unclaimed requests;
- running low.

Each item has a count, at most 10 rows and a link to the screen where it is handled.

**Blocked by:** 01

**Status:** resolved

- [x] `GET /api/admin/reports/exceptions` per the spec's "Exceptions panel" section. The constants `STALE_REFUND_DAYS = 3` and `LOW_STOCK_THRESHOLD = 2` live in `api/src/reports/`. The remaining-balance-overdue item shares its condition with `preorder-campaigns/attention`.
- [x] Web: the "Cần xử lý" block on `/admin`. The old counts stay. People without the permission do not see the block and do not call the API.
- [x] Tests, each item with one qualifying case and one non-qualifying case:
  - a 2-day-old refund is not stuck;
  - on hand − reserved = 3 is not running low;
  - a discontinued variant or a draft product does not qualify;
  - a late pre-order that has been delivered does not qualify;
  - a closed request does not qualify.

  Also: 403 without permission.

Spec: "Exceptions panel".

## Implementation decisions

- **API:** `GET /api/admin/reports/exceptions`, not by period. Each item returns `{ count, items }` (at most 10 rows, oldest first). The response includes `thresholds` so the page shows the right number of days and units.
- **Thresholds:** `STALE_REFUND_DAYS = 3`, `LOW_STOCK_THRESHOLD = 2`, in `api/src/reports/exceptions.ts`.
- **Late pre-orders** include only `processing` orders (deposit paid). Orders awaiting a deposit are not yet a commitment and will expire by themselves. `deliveryTo` (a `DATE` column) is compared with today in Vietnam time.
- **Remaining balance overdue** uses `DEPOSITED_PREORDER` + `remainderOverdueAt`, the same condition as `preorder-campaigns/attention`.
- **Unclaimed requests** = a non-closed status (`new`, `in_progress`, `waiting_customer`) and nobody assigned.
- **Running low:** the count covers every matching variant, since variants are few, then the first 10 rows are taken, sorted by sellable quantity ascending.
- **Web:** the `AdminExceptionsPanel` component sits at the top of `/admin`, rendered only when `canOpen('/admin/reports')`. Each card has a count, a short list, an "và N việc khác" (and N more) link when there are more, and a link to the handling screen filtered by `canOpen`. The home page's old counts stay.
