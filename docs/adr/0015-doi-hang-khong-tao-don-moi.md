# An exchange does not create a new order; only the same product at the same price

An exchange (GLOSSARY) is part of a **support request** attached to the original order, not a new order. Customers can only exchange for another variant of the **same product** whose current price **equals** the order line's price, so no money changes hands. The sequence:

1. Staff accept the request: the system reserves the new variant right away, so it is not sold to someone else.
2. The warehouse receives the goods the customer sends back: return to stock or record as damaged, ledger type `return`.
3. The warehouse hands over the new variant, with a tracking number: a sale issue line, pointing back to the original order.

The order line keeps its snapshot from checkout. The request records "from variant A to variant B, quantity n", so the system knows which variant the customer holds.

## Considered Options

- **A separate exchange order** (zero price, or charging the difference). This means handling price differences, vouchers already used, shipping fees and a new payment, while the real need is changing size or colour at the same price.
- **Return, then check out again.** The customer has to receive a refund and then pay again. The price may change, or the goods may sell out, between the two steps. Exchanges for a different product or a different price still go this way.

## Consequences

- Reports (M7) read outgoing goods from the stock ledger: an order can have several sale issue lines (the first delivery and each exchange delivery), not just one.
- The new variant is shipped only after the old goods are received. Exchanges are slower, but no goods are lost when a customer never sends theirs back.
- If exchanges at a different price are needed later, this decision must change or the exchange-order option be added.
