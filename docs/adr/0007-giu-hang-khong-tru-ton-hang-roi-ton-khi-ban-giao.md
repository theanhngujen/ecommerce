# A reservation does not reduce on hand; goods leave stock at handover

When a customer checks out, the order holds goods with a separate counter (`reserved`) next to on hand (`on_hand`), time-limited while unpaid and without a time limit once paid. On hand only decreases, together with a sale issue line in the stock ledger, at handover to the carrier. Customers see a variant in stock when on hand minus reserved is greater than 0; this replaces ADR 0006's "on hand > 0" condition, and the rest of ADR 0006 stands. We chose this because on hand is defined as the goods physically in the warehouse: reducing it at payment would make the stock ledger and stock counts disagree with goods still on the shelf waiting to be packed, while an expired order only needs to release its reservation without writing two opposite ledger lines.

## Considered Options

- Reduce on hand at checkout and add it back when the order expires: the stock ledger fills with reserve/release lines that do not reflect real movement of goods.
- Reduce on hand at payment: a stock count while orders wait to be packed would report false shortages.

## Consequences

- The "never negative" guard must apply to both: `reserved <= on_hand` when reserving, and `on_hand >= 0` at handover; a stock count that lowers on hand below the reserved amount must be blocked or warned about.
- Every place that reads "in stock" (product page, search, in-stock-first sorting) switches to `on_hand - reserved > 0`.
