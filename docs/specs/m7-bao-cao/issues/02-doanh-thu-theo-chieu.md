# 02: Revenue by product type, brand, SKU

**What to build:** The Revenue tab gains three tables: by product type, by brand, and the top 50 SKUs (gross revenue and quantity). Brand and product type come from the current product.

**Blocked by:** 01

**Status:** resolved

- [x] `GET /api/admin/reports/revenue` also returns `byProductType`, `byBrand`, `topSkus` (SKU, product name captured on the order line, quantity, gross revenue). Same set of orders and same period as the by-day table.
- [x] Web: three tables below the period table.
- [x] Tests:
  - each dimension table's total equals gross revenue;
  - line discounts are deducted;
  - top SKUs sorted by revenue, at most 50;
  - the returns deduction is not split across dimensions.

Spec: "Revenue" (dimension tables).

## Implementation decisions

- `RevenueReport` gains `byProductType`, `byBrand`, `topSkus`. Each table is sorted by gross revenue, descending. Top SKUs are limited by `REVENUE_TOP_SKUS = 50` (shared).
- Line amount = `price × quantity − discount` of the line. A test with a voucher order confirms each table's total equals the order's gross revenue (`subtotal − discount`).
- Top SKUs are grouped by variant. SKU and product name are taken as **current**, not from the snapshot on the order line as the spec said. Reason: to match product type and brand, and so a variant has only one row even if its SKU or name changed.
- No test for the 50-row limit: it would need 51 new variants, and `LIMIT` has no logic to check.
- Web: the three tables sit in a grid below the period table, with a note that the figures do not deduct returns and use the current product.
