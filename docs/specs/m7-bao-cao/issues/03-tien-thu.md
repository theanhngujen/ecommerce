# 03: Collections, deposits held, still due

**What to build:** The Collections tab with:
- money in by day/month, split by purpose;
- money out (completed refunds) split by origin;
- net collections;
- four point-in-time figures: deposits held, still due, being refunded, needs reconciliation.

**Blocked by:** 01

**Status:** resolved

- [x] `GET /api/admin/reports/collections` per the spec's "Collections" section:
  - money in by `paidAt` and `purpose`;
  - money out is `succeeded` refunds by `completedAt` and `origin`;
  - the point-in-time figures. Still due uses `remainingOf` and `DEPOSITED_PREORDER`.
- [x] Web: the Collections tab (four figures at the top, the period table).
- [x] Tests:
  - transactions split by the right purpose;
  - a transaction arriving after the order was cancelled is still money in;
  - `pending`/`processing`/`failed` refunds are not deducted;
  - deposits held and still due are correct for deposit-paid, arrived, delivered and cancelled orders;
  - being refunded and needs reconciliation have the right counts and totals.

Spec: "Collections".

## Implementation decisions

- API: `GET /api/admin/reports/collections`, with the same query and permission as revenue. Each row has money in split by purpose, money out split by origin, and net collections. Plus a `snapshot` with the point-in-time figures.
- **Money out has only three origins:** cancellation, reconciliation, return. `retry` refunds resolve to the origin of the chain's root refund (a recursive CTE over `retry_of_id`), so the business owner does not see a confusing "recreated" column.
- **Deposits held** = money received − money refunded, for pre-orders not delivered and not cancelled. This includes the remaining balance if the customer has paid it but the goods are not delivered yet; the page says so. Only orders with a figure > 0 are counted.
- **Still due** = the sum of (`total − depositAmount`) for `DEPOSITED_PREORDER`, i.e. `remainingOf` computed as an aggregate.
- Being refunded and needs reconciliation use Prisma's `aggregate`. The "Cần đối soát" (needs reconciliation) figure on the page links to `/admin/reconciliation`.
