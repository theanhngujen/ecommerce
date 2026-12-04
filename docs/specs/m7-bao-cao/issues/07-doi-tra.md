# 07: Returns, exchanges and warranty report

**What to build:** The Returns & exchanges tab with:
- the number of return and exchange requests by outcome;
- quantity by reason × product type;
- the return rate by product type;
- the number of warranty requests by outcome.

**Blocked by:** 01

**Status:** resolved

- [x] `GET /api/admin/reports/returns` per the spec's "Returns & exchanges" section. Return rate = accepted return quantity / quantity delivered in the period, by product type.
- [x] Web: the Returns & exchanges tab, with a note that numerator and denominator are not the same set of orders.
- [x] Tests:
  - counts by type × outcome (undecided, accepted, rejected);
  - quantity by reason × product type;
  - the right return rate;
  - a product type with nothing delivered gives `null`;
  - warranty by outcome, no outcome yet meaning in progress.

Spec: "Returns & exchanges".

## Implementation decisions

- **API:** `GET /api/admin/reports/returns?from&to`. Four queries:
  - return/exchange requests by decision;
  - request lines by reason × product type;
  - units delivered in the period by product type;
  - warranty by outcome.
- **The line table** includes exchange requests. Exchange lines have no reason (`reason: null`), so the web groups them into one "Đổi hàng" (exchange) row. The table counts every request created in the period, rejected ones included.
- **Return rate**: the numerator takes only lines of accepted return requests. A product type shows only when goods were delivered or returned in the period.
- **Warranty outcomes** have two values beyond `WarrantyOutcome`: `declined` (the request was refused at intake, no outcome) and `in_progress`. The result always has every value.
- After this ticket all 6 tabs are done, so the `ready` flag and the "Sắp có" label in the parent page were removed.
