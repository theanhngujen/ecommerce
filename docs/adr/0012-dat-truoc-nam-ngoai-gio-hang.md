# Pre-orders stay outside the cart; each pre-order holds one variant

Customers pre-order with the "Đặt trước" (pre-order) button on the product page. The button leads straight to the pre-order page for exactly one variant (1–5 units) and creates a pre-order with one order line, with the deposit paid in one go. The cart holds only in-stock goods, as in M3. The project overview (section 5.3) proposed letting the cart hold both kinds and then splitting into several orders. We do not do that, because one checkout producing several orders brings a lot with it: several payments, or a "payment session" spanning several orders while VNPAY ties one transaction to one `vnp_TxnRef`; splitting the shipping fee and the voucher so no benefit is doubled; and settling a combined-delivery policy. Each pre-order also belongs to exactly one pre-order campaign, so it has exactly one delivery promise.

## Considered Options

- Mixed cart, split into an in-stock order and a pre-order, paid one after the other: the customer goes through the gateway twice, and abandoning halfway leaves a dangling order.
- Mixed cart, split orders but one combined payment: needs a payment entity above the orders, allocation of incoming money to each order, and reconciliation when amounts mismatch.

## Consequences

- To pre-order two sizes or two products, the customer has to pre-order twice. If a mixed cart is needed later, move to the split-orders, pay-one-after-the-other option.
- When M5 adds vouchers, the benefit on a pre-order is applied once on the order, not separately to the deposit and the remaining balance.
