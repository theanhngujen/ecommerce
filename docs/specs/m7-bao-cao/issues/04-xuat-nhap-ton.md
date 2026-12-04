# 04: Stock movement report

**What to build:** The Stock movement tab. Each variant has the columns:
- period opening stock;
- received (stock receipts + opening stock);
- sale issues;
- returned goods;
- adjustment up, adjustment down;
- period closing stock.

Filterable by product type, brand, "only variants with movement". Paged at 100 rows, with a totals row.

**Blocked by:** 01

**Status:** resolved

- [x] `GET /api/admin/reports/stock` per the spec's "Stock movement" section:
  - period opening/closing stock from `on_hand_after` of the last ledger line (by `seq`) before the period / up to its end;
  - movements by `kind`.

  The SQL query uses the `(variant_id, seq)` index and `created_at`.
- [x] Web: the Stock movement tab with filters, table and paging.
- [x] Tests:
  - the invariant opening + movements = closing, with all of `opening`, `receipt`, `sale`, `return`, `adjustment` ±;
  - variants with no movement in the period still show, unless the filter is on;
  - variants with no ledger line up to the end of the period do not show;
  - filtering by product type, brand;
  - the totals row.

Spec: "Stock movement". GLOSSARY: "Period opening stock"/"Period closing stock" differ from "Opening stock".

## Implementation decisions

- **API:** `GET /api/admin/reports/stock?from&to&productType&brandId&movedOnly&page`, query `StockReportQuery`. The period shares its validation with `ReportQuery`; zod cannot `extend` a refined schema, so the period check was split into `checkPeriod`. `groupBy` is ignored.
- **One CTE per variant:**
  - period opening/closing stock are subqueries for `on_hand_after` of the last ledger line (`ORDER BY seq DESC`) with `created_at` before the start / before the end of the period;
  - movements in the period are `sum(...) FILTER` by kind.

  Two queries share the CTE: one fetches the page (100 rows, sorted by SKU), the other the row count and the totals row of the whole filtered result.
- **The brand list for the filter:** the response also has `brands` (brands with variants in the ledger). Reason: the accountant lacks `catalog.edit` so cannot read `/api/admin/brands`.
- The SKU links to the variant's stock ledger when the viewer can open that page (`canOpen`). The accountant has no stock permission and sees plain text.
- **Tests** move ledger lines before the period with `backdateStock` (`test/support/backdate.ts`). The invariant is checked with a stock receipt, a sale issue, returned goods from a return, and adjustments both up and down. The `opening` kind has its own test: the ledger line is built with Prisma, because this kind only arises through the Excel import.
