# 05: Voucher effectiveness

**What to build:** The Vouchers tab. Each voucher has:
- redemptions;
- total discount;
- merchandise value after discount;
- number of delivered orders.

Only non-cancelled orders created in the period count.

**Blocked by:** 01

**Status:** resolved

- [x] `GET /api/admin/reports/vouchers` per the spec's "Vouchers" section. Sorted by redemptions, descending.
- [x] Web: the Vouchers tab. The code links to the voucher's edit page.
- [x] Tests:
  - cancelled orders do not count;
  - the period is by order creation date, not delivery date;
  - the discount is the amount captured on the order;
  - the delivered order count is correct.

Spec: "Vouchers".

## Implementation decisions

- **API:** `GET /api/admin/reports/vouchers?from&to`, query `ReportQuery` (ignoring `groupBy`). The response has the rows (only vouchers with at least one redemption in the period) and a totals row.
- **The code and discount level** (`kind`, `amount`, `percent`, `maxDiscount`) come from the voucher's current configuration, so the web can reuse `voucherValueLabel`. The discount is the amount captured on each order.
- **Delivered orders** = `fulfillment_status = delivered`, as of viewing, not limited to the period.
- The code links to the voucher's edit page when the viewer can open it (`canOpen('/admin/vouchers')`).
- **Tests** move the order creation date back with `prisma.order.update`. The `order` table is not append-only, so no trigger needs disabling.
- The "Nhóm theo" (group by) field of the period picker shows only on the Revenue and Collections tabs; the other tabs are whole-period tables.
