# Spec: M7 — Reports

**Status:** resolved

Sources: `docs/project-overview.md` (sections 2, 4, 6.1, 10.2), the Out of Scope items marked "M7" in specs M2–M6b, and the requirements session of 2026-11-20 (21 questions, the user accepted every proposal). Architecture decisions: `docs/adr/0016-doanh-thu-ghi-theo-ngay-giao.md` (new), `docs/adr/0014-hoan-tien-la-truc-rieng.md`, `docs/adr/0015-doi-hang-khong-tao-don-moi.md`. New terms in the GLOSSARY, **Reports** section: Revenue, Collections, Returns deduction, Period opening stock/Period closing stock, Confirmed order, Abandoned order.

## Problem Statement

After M6b the shop can sell, collect money, cancel, refund and handle returns and exchanges. But the business owner has nowhere that answers:
- how much was sold this month, which brands and products sell best;
- how much was collected, how much refunded, how much in deposits is held, how much customers still owe;
- goods received, sold and returned for each SKU in the period;
- which vouchers brought in orders;
- how many cancellations, refunds and returns there are, and why;
- what is waiting for a decision today.

Finding out means opening order after order and adding by hand. The project overview requires "summaries of sales, transactions, deposits, amounts still due and orders needing action", and reports must separate deposits of undelivered orders from the value of completed orders.

## Solution

The admin gains a **Reports** section ("Báo cáo") with 6 tabs: Revenue, Collections, Stock movement, Vouchers, Cancellations & refunds, Returns & exchanges. Each tab has a date range picker (Vietnam time, defaulting to this month), tables of figures and an export-to-Excel button. The admin home page gains an **exceptions panel** gathering the items waiting for a decision, each with a link to the screen where it is handled.

Revenue and collections are two separate axes (ADR 0016). Every figure is computed directly from the source tables on each view, so it always matches the order screens. Only the owner and the accountant can view reports.

## User Stories

### Business owner

1. As the business owner, I want to see revenue by day or month over a date range, split into in-stock and pre-order, to know how much the shop sold.
2. As the business owner, I want to see revenue by product type and brand, and the top products/SKUs by revenue and quantity.
3. As the business owner, I want returns deducted from revenue, and the shipping fee and forfeited deposits on separate lines, so I do not confuse them with sales.
4. As the business owner, I want to see collections by day, split into full payments, deposits and remaining balances, minus refunded money.
5. As the business owner, I want to know how much the shop currently holds in deposits, how much customers still have to pay, how much is being refunded and how many items await reconciliation.
6. As the business owner, I want to see for each voucher how many redemptions it had, how much it discounted and how much merchandise value it brought in.
7. As the business owner, I want the cancellation rate of confirmed orders by reason and way of selling, with abandoned orders kept separate.
8. As the business owner, I want the total and count of refunds by origin (cancellation, reconciliation, return) and by status.
9. As the business owner, I want the number of return and exchange requests by reason, product type and outcome, the return rate by product type, and warranty outcomes.
10. As the business owner, right on the admin home page, I want to see what is waiting:
    - open reconciliation items;
    - refunds stuck for more than 3 days;
    - orders past their remaining-balance deadline;
    - pre-orders past their delivery promise;
    - support requests nobody has claimed;
    - variants running low.
11. As the business owner, I want to export each report to Excel with the current filters.

### Accountant, warehouse

12. As the accountant, I want the same reports as the business owner, to reconcile collections with bank statements.
13. As the accountant, I want each variant's stock movement in the period: period opening stock, received, sale issues, returned goods, adjustments, period closing stock. Filterable by product type and brand.
14. As warehouse or sales staff without report permission, I still see the admin home page as today, with no money figures.

## Implementation Decisions

### General

- **A new permission `report.view`**, granted to the owner (automatically through `Permission.options`) and the accountant. Every report API, the exceptions panel and Excel export require it.
- **APIs** under `/api/admin/reports/`: `revenue`, `collections`, `stock`, `vouchers`, `cancellations`, `returns`, `exceptions`. Read-only, not through `audited()`, no audit records.
- **Period:**
  - query `from`, `to` as `YYYY-MM-DD`, on the Asia/Ho_Chi_Minh calendar: from 00:00 on `from` to the end of `to`;
  - `groupBy` is `day` or `month`;
  - `from > to` or a range longer than 366 days returns 400;
  - the web default is from the 1st of this month to today.

  Converting the period to UTC bounds and grouping by Vietnam day/month happen in one shared place (`api/src/reports/period.ts`). SQL groups with `date_trunc(..., at time zone 'Asia/Ho_Chi_Minh')`.
- **Computed directly** from the source tables (orders, order lines, order events, transactions, refunds, the stock ledger, support requests) on every call. No summary tables or jobs. Aggregate queries are written with `$queryRaw` where Prisma cannot group. Add indexes later if slow.
- **Money** is returned as VND numbers of type `number`, like other APIs.
- Request/response schemas live in `shared/src/reports.ts`.

### Revenue (ADR 0016)

- **Orders counted for revenue:** `completed` orders with a `delivered` event. The delivery date is the `createdAt` of the `delivered` event; a completed order has only one such event.
- **Gross revenue** of a line = `price × quantity − discount` of the line. Of an order = `subtotal − discount`.
- **Returns deduction** = the sum of `amount` of refunds with `origin = return`, `status = succeeded`, by `completedAt`. Deducted only in the by-day/by-month table, not split down to SKU, product type or brand.
- **Net revenue** = gross revenue − returns deduction.
- **Shipping fee** of orders counted for revenue is a separate column, not added to revenue.
- **Forfeited deposits** are a separate line, not added to revenue. For pre-orders cancelled in the period (by `cancelledAt`): the order's total transactions − the total of its refunds that are not `failed`, counted only when > 0. For an order with an unfinished refund, this figure already deducts the amount being refunded.
- **The period table**: day/month, number of delivered orders, gross revenue (split in-stock / pre-order), returns deduction, net revenue, shipping fee, forfeited deposits. Totals at the top of the page.
- **Dimension tables** (same period, gross revenue and quantity only):
  - product type;
  - brand;
  - top 50 SKUs by revenue (with the product name captured on the order line, and quantity).

  Brand and product type come from the variant's current product, through `order_line.variant_id` → variant → product. Order lines do not capture these two.
- Exchanges do not affect revenue (ADR 0015).

### Collections

- **Money in** = the sum of `payment_transaction.amount` by `paidAt`, split by `purpose` (`full`, `deposit`, `remainder`). A transaction arriving after the order was cancelled (needs reconciliation) still counts as money in. Its refund is deducted on the money-out line.
- **Money out** = the sum of `refund.amount` with `status = succeeded`, by `completedAt`, split by `origin`.
- **Net collections** = money in − money out. The by-day/by-month table has totals.
- **Point-in-time figures** (not by period, no history):
  - **Deposits held**: for pre-orders not cancelled and not delivered (`fulfillmentStatus ≠ delivered`), total transactions − total completed refunds;
  - **Still due**: the sum of `remainingOf(order)` for `DEPOSITED_PREORDER` orders. Orders with nothing paid are not counted;
  - **Being refunded**: the total and count of `pending` + `processing` refunds;
  - **Needs reconciliation**: the number of `open` items and their total amount.

### Stock movement

- Each variant has the columns:
  - **Period opening stock**: `on_hand_after` of the last ledger line before the start of the period (by `seq`), or 0 if none;
  - **Received** = the sum of `receipt` + `opening`;
  - **Sale issues** = the absolute value of the sum of `sale` (including exchange goods shipped);
  - **Returned goods** = the sum of `return` (including goods returned after a failed delivery and goods customers returned or exchanged);
  - **Adjustment up**, **Adjustment down**: the sums of positive and negative `adjustment`;
  - **Period closing stock**: `on_hand_after` of the last ledger line up to the end of the period.

  A tested invariant: opening + received − sale issues + returned + up − down = closing.
- **Variants shown in the table** are those with at least one ledger line up to the end of the period, even with no movement in the period. An option shows "only variants with movement".
- Filter by product type, brand. Sorted by SKU. Paged at 100 rows. A totals row covers the whole filtered result.
- Quantities only, no stock value (no cost).

### Vouchers

- **Orders counted**: orders with a voucher, created in the period (by `createdAt`), not cancelled.
- Each voucher has:
  - code, type;
  - redemptions (number of non-cancelled orders);
  - total discount;
  - merchandise value after discount of those orders;
  - number of those orders delivered as of viewing.

  Sorted by redemptions, descending.

### Cancellations & refunds

- **Confirmed order** (GLOSSARY): an order created in the period with a `paid`, `deposit_paid` or `restored` event.
- **Cancellation rate** = confirmed orders with a `cancelCause` / confirmed orders. Split by `cancelCause` and by `kind`. A zero denominator shows "—".
- **Abandoned order** (GLOSSARY): an order created in the period, cancelled, with no `cancelCause`. Counted by `cancelReason` (`expired`, `customer`, `staff`), not included in the cancellation rate.
- **Refunds**: refunds created in the period, grouped by `origin` × current status, each cell with a count and a total.

### Returns & exchanges

- **Requests counted**: `return` and `exchange` requests created in the period.
- A table of request counts by type × outcome: accepted, rejected, undecided.
- **Line table**: total quantity by reason × product type (the product type of the order line's product).
- **Return rate by product type** = total line quantity of accepted return requests created in the period / total line quantity of orders delivered in the period. Numerator and denominator are not the same set of orders; the page notes this. A zero denominator shows "—".
- **Warranty**: the number of `warranty` requests created in the period, split by outcome (`warrantyOutcome`, "in progress" when not set yet).

### Exceptions panel

- `GET /api/admin/reports/exceptions`, with no period, computed at viewing time. Each item has a count and at most the first 10 rows, with links:
  1. **Needs reconciliation**: `open` items → `/admin/reconciliation`.
  2. **Stuck refunds**: `pending` or `processing` refunds created more than 3 days ago → the order page.
  3. **Remaining balance overdue**: `DEPOSITED_PREORDER` with `remainderOverdueAt` → the order page. Same condition as `/api/admin/preorder-campaigns/attention`.
  4. **Late pre-orders**: pre-orders not cancelled, not delivered, with `deliveryTo` before today (Vietnam time) → the order page.
  5. **Unclaimed requests**: support requests not closed and with nobody assigned → the request page.
  6. **Running low**: `active` variants of `published` products with on hand − reserved ≤ 2 (including 0) → the variant's stock page. The threshold is a constant in code.
- The 3-day and 2-unit thresholds are named constants in `api/src/reports/`, confirmed unchanged (2026-11-23).

### Excel export

- `GET /api/admin/reports/<report>.xlsx`, with the same query as the JSON API and the same `report.view` permission. Not available for the exceptions panel.
- Uses `exceljs` (already present).
- Each file has:
  - a first row with the report name, the period and the export time (Vietnam time);
  - one sheet per table of the tab;
  - money and quantities as numeric cells, formatted `#,##0`;
  - the file name `bao-cao-<tab>-<from>-<to>.xlsx`.
- Files contain no customer names, phone numbers, emails or addresses, only totals, SKUs, product names, voucher codes and order codes. The stock movement export returns every row, unpaged.
- No audit records.

### Web

- A **Reports** menu item (`/admin/reports`), shown only with `report.view`. The six tabs are six child routes sharing the period picker (from date, to date, group by day/month). The period picker lives in the query string so links can be shared.
- Each tab has total figures at the top, the tables, and an "Xuất Excel" (export to Excel) button. No charts.
- Home page `/admin`: a "Cần xử lý" (needs action) block shows the exception items (count, a short list, links) with `report.view`. People without this permission see the home page as today.

## Testing Decisions

- Tests go through HTTP on a real Postgres as in earlier milestones. Data is built through real operations (checkout, the payment simulator, handover, delivered, cancel, refund, return), not inserted into tables directly, except when a specific timestamp is needed. Prior art: `order-cancel-paid.test.ts`, `refunds.test.ts`, `stock.test.ts`.
- Behaviours that must be tested:
  - **Permissions:** without `report.view`, 403 on every endpoint, including `.xlsx`; the accountant can view.
  - **Period:** an order delivered at 23:30 Vietnam time on the 31st belongs to the 31st, not the next day; `from > to` or more than 366 days returns 400; grouping by month is correct.
  - **Revenue:**
    - only delivered orders, by delivery date;
    - a pre-order with a deposit this period and delivery next period counts in the next period;
    - the shipping fee and forfeited deposits are not in revenue;
    - return refunds are deducted on their completion date, unfinished ones are not deducted;
    - exchanges do not change the figures;
    - totals by product type/brand equal gross revenue.
  - **Collections:**
    - transactions split by the right purpose;
    - failed or pending refunds are not deducted;
    - deposits held and still due are correct for one deposit-paid order, one arrived order, one delivered order and one cancelled order.
  - **Stock movement:**
    - the invariant opening + movements = closing with all five ledger types;
    - opening stock takes the right line before the period;
    - filtering by product type, brand.
  - **Vouchers:** cancelled orders do not count as redemptions; the period is by order creation date.
  - **Cancellations & refunds:**
    - an unpaid expired order is abandoned, not in the cancellation rate;
    - a cancelled paid order counts in the rate under the right reason;
    - refunds grouped by the right origin × status.
  - **Returns & exchanges:** counts by reason and product type; the return rate; a zero denominator returns `null`.
  - **Exceptions:** each item has one case that qualifies and one that does not (a 2-day-old refund is not stuck; on hand 3 is not running low; a discontinued variant does not qualify).
  - **Excel:** the right content type; reopened with `exceljs` it shows numeric cells and the header row; no customer emails or phone numbers.
- E2E: the owner signs in → opens Reports → changes the period → sees the revenue of a delivered order → exports to Excel and the file downloads. The accountant sees the Reports menu; warehouse staff do not.

## Out of Scope

- Cost, gross profit, stock value (needs a purchase price on stock receipts and a costing method; for the accountant to decide, in a separate milestone).
- Purchase completion rate (no checkout session data). AI advice effectiveness (M8). On-time delivery rate for in-stock orders (no delivery promise).
- Charts; summary tables or precomputing jobs; history of deposits held and still due at period end.
- Separating VAT; separating return shipping from return refunds; splitting the returns deduction down to SKU.
- Configuring exception thresholds in the UI; emails or notifications to the business owner.
- Reports by customer, by staff member, by province.

## Further Notes

- The 2026-11-20 session settled:
  - M7 includes 6 reports plus the exceptions panel, one milestone, not split;
  - no cost;
  - revenue and collections are two axes (ADR 0016);
  - revenue = merchandise value after discount, with the shipping fee and forfeited deposits separate, VAT not separated;
  - the `report.view` permission for the owner and the accountant;
  - periods on the Vietnam calendar, grouped by day or month;
  - tables and Excel, no charts;
  - computed directly;
  - the returns deduction subtracts every `return` refund in full;
  - revenue dimensions by current product;
  - deposits held and still due only at viewing time;
  - the period opening/closing stock column names;
  - vouchers by order creation date;
  - the cancellation rate over confirmed orders, abandoned orders separate;
  - the return rate by product type;
  - fixed exception thresholds;
  - the exceptions panel on the admin home page;
  - Excel without personal data.
- The admin home page already has counts (orders, reconciliation, pre-orders needing action, unclaimed requests) under other permissions. The "Cần xử lý" block is added for people with `report.view` and does not remove the old counts.
- **Confirmed (2026-11-23, the user deciding for the business owner): keep the figures and content below as they are.**
  1. The revenue definition: recorded by delivery date, excluding the shipping fee, forfeited deposits separate (ADR 0016).
  2. The "running low" threshold = ≤ 2 units still sellable.
  3. A refund counts as "stuck" after 3 days unfinished.
