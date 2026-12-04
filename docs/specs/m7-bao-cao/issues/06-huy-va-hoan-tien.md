# 06: Cancellations and refunds

**What to build:** The Cancellations & refunds tab with:
- the cancellation rate over confirmed orders, split by reason and way of selling;
- abandoned orders by reason;
- refunds created in the period by origin × status.

**Blocked by:** 01

**Status:** resolved

- [x] `GET /api/admin/reports/cancellations` per the spec's "Cancellations & refunds" section:
  - confirmed order = has a `paid`, `deposit_paid` or `restored` event;
  - an order cancelled after payment is one with a `cancelCause`;
  - abandoned order = cancelled, no `cancelCause`, split by `cancelReason`.
- [x] Web: the Cancellations & refunds tab. A zero denominator shows "—".
- [x] Tests:
  - an unpaid expired order, a customer cancellation and a staff cancellation before payment are all abandoned;
  - a cancelled paid order counts in the rate under the right reason and way of selling;
  - an order restored through reconciliation is a confirmed order;
  - refunds grouped correctly;
  - a zero denominator returns `null`.

Spec: "Cancellations & refunds". GLOSSARY: "Confirmed order", "Abandoned order".

## Implementation decisions

- **API:** `GET /api/admin/reports/cancellations?from&to`. One query groups orders created in the period by (way of selling, cancelled, `cancelCause`, `cancelReason`, confirmed); the rest is summed in JS.
- **Confirmed order** = has a `paid`, `deposit_paid` or `restored` event.
- **Order cancelled after payment** = a confirmed order, cancelled, with a `cancelCause`.
- **Abandoned order** = a cancelled order without a `cancelCause`, counted by `cancelReason`. This includes expired orders whose money arrived later and was resolved by a refund (not restored).
- `byCause` and `abandoned` always contain every enum value, including zeros, so the tables stay stable. Rates are numbers 0–1, `null` when the denominator is 0.
- **Refunds** are grouped by the origin of the retry chain's root, through the `REFUND_ROOTS` CTE split out of `collections.ts` (shared with collections), crossed with the current status. The period is by refund creation date.
- **Tests** put abandoned orders in a separate test, because checkout and pre-order share the limit of 5 per hour per IP.
