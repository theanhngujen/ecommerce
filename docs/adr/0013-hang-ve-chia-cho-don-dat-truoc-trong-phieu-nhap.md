# Incoming goods are allocated to pre-orders inside the stock receipt, one unit at a time, in deposit order

A pre-order does not reserve goods when the customer pays the deposit, because the goods are not in the warehouse yet. At that point the order only takes a pre-order allocation of the campaign, and an allocation is not a reservation. Goods are reserved for a pre-order only once they have arrived at the warehouse. Every stock receipt, whether linked to a campaign or not, automatically allocates each variant's goods to the deposit-paid pre-orders waiting for that variant. The allocation happens in the same transaction as the stock receipt, in order of deposit time across the whole system, one unit at a time, so an order can be partially reserved. Only the surplus becomes in-stock goods. If on hand were increased first and goods allocated afterwards, then between the two steps the variant would be "in stock" (ADR 0007), and a customer buying right then could take goods belonging to someone who paid a deposit. If warehouse staff had to link the stock receipt to a campaign, simply forgetting to link it would get the goods sold the same way.

## Considered Options

- An "allocate to campaign" action separate from the stock receipt: leaves a gap in which deposit holders' goods can be sold.
- Stock receipts linked to a campaign: depends on warehouse staff remembering to link them.
- Allocate whole orders only, skipping orders that do not fit: surplus goods could become in-stock goods while an earlier-deposit order is still waiting.

## Consequences

- A pre-order has a reserved quantity. The order becomes "arrived" and is invited to pay the remaining balance only when this number equals the order line's quantity. Goods reserved for a pre-order have no time limit.
- Stock adjustments and opening stock do not allocate. Goods that come back through an adjustment become in-stock goods.
- The stock receipt screen must say beforehand how many units will be reserved for pre-orders.
- An order still awaiting its deposit when goods arrive is not allocated. If it pays the deposit later, it waits for the next stock receipt.
