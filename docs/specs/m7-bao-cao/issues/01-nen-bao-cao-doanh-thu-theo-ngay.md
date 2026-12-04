# 01: Report foundation and revenue by day

**What to build:**
- The `report.view` permission and the Reports menu item, with a period picker.
- The Revenue tab with the by-day/by-month table. This is the tracer: it goes all the way from the permission, the Vietnam-time period and the query to the page. The later tabs reuse this frame.

**Blocked by:** —

**Status:** resolved

- [x] `report.view` in `Permission` (`shared/src/staff.ts`), granted to the accountant; the owner has it automatically.
- [x] `api/src/reports/period.ts`: parse `from`, `to`, `groupBy`; convert to UTC bounds on Asia/Ho_Chi_Minh; 400 when `from > to` or more than 366 days. Schemas in `shared/src/reports.ts`.
- [x] `GET /api/admin/reports/revenue` (`report.view`), per the spec's "Revenue" section:
  - per period: day/month, number of delivered orders, gross revenue split in-stock / pre-order, returns deduction, net revenue, shipping fee, forfeited deposits;
  - a totals row.

  The delivery date comes from the `delivered` event.
- [x] Web:
  - `/admin/reports` with 6 tabs (the 5 not yet built show "Sắp có", coming soon);
  - the period picker lives in the query string, defaulting to the 1st of this month through today;
  - Revenue tab: total figures + table;
  - the menu item shows only with `report.view`.
- [x] HTTP tests:
  - 403 without permission; the accountant can view;
  - the Vietnam day boundary (23:30 on the 31st);
  - 400 for a bad period;
  - undelivered orders not counted;
  - a pre-order with a deposit last period and delivery this period counts this period;
  - shipping fee and forfeited deposits in separate columns;
  - a completed `return` refund is deducted on the right day, an unfinished one is not;
  - exchanges do not change the figures;
  - grouping by month.

Spec: "General", "Revenue", "Web".

## Implementation decisions

- API: `GET /api/admin/reports/revenue?from=YYYY-MM-DD&to=YYYY-MM-DD&groupBy=day|month`, with the `report.view` permission set on the `/reports` router.
- Period validation lives in the `ReportQuery` schema (`shared/src/reports.ts`): `from > to` or more than 366 days gives 400 with the error on the `to` field. The web uses the same schema to report errors before calling the API.
- `api/src/reports/period.ts`:
  - the period converts to UTC `[start, end)` with a fixed UTC+7 offset (Vietnam has no daylight saving);
  - `inPeriod` compares `TIMESTAMP` columns (UTC) with bounds cast to UTC, so it does not depend on the DB session's `TimeZone`;
  - `bucketOf` groups with `to_char((column AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', …)`.

  Every day/month of the period has a row, even with no figures.
- Forfeited deposits deduct every refund of the order that is not `failed`, including those in progress. Counted only when what remains is > 0.
- Tests need specific delivery or payment dates. `test/support/backdate.ts` temporarily disables the append-only trigger of `order_event`/`payment_transaction` in a transaction on the test's own DB, then changes the timestamp.
- Web:
  - `/admin/reports` is the parent page, with tabs and the period picker (query string, through `useReportPeriod`), rendering `<NuxtPage />`;
  - `/admin/reports` redirects to the Revenue tab;
  - tabs not yet built show "Sắp có";
  - the "Báo cáo" (Reports) menu item sits in the Overview group.
- Fixed after review: the **returns deduction** includes refunds recreated (`retry`) from a failed return refund. The query resolves to the chain's root origin through `REFUND_ROOTS` (`api/src/reports/sql.ts`), like Collections and Cancellations & refunds. It has its own test.
