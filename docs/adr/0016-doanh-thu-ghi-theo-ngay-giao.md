# Revenue is recorded by delivery date, kept fully apart from collections

Reports have two axes that are never added together (GLOSSARY "Revenue", "Collections"):

- **Revenue** is the merchandise value after discounts of orders delivered to the customer, recorded by delivery date (the `delivered` event). Returns reduce revenue on the date the refund with `origin = return` completes.
- **Collections** are the amounts the payment gateway reports, by `paidAt`, minus completed refunds by `completedAt`.

Reason: the project overview requires reports to separate deposits of undelivered orders from the value of completed orders, so the business owner does not confuse money received with delivery results. For pre-orders, money comes in at several points (deposit, then remaining balance) before the goods reach the customer. If revenue were recorded when money arrives, one order would be split across several periods, and an order later cancelled would falsify a past period's figures.

## Considered Options

- **Record when money arrives.** Easiest to compute, but folds deposits for goods not yet arrived into revenue. This is exactly what the project overview asks to avoid.
- **Record at handover.** Figures appear earlier than the delivery date, but an order whose delivery fails and is then cancelled needs a reversal.

## Consequences

- Example: a pre-order with a deposit in January and delivery in March counts its entire merchandise value in March revenue. The deposit received in January is still in January's collections. Until delivered, the order sits in "deposits held".
- Revenue excludes the shipping fee (in a separate column), does not separate VAT, and excludes forfeited deposits (a separate line).
- A return refund may include the return shipping cost, because the accountant enters one total. The whole amount is deducted in the "Hàng trả lại" (returns deduction) column, not split.
- Cost and gross profit are not available yet: stock receipts have no purchase price, and the costing method needs the accountant's decision.
