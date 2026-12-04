# Refunds are a separate axis, done in two steps, with the manual path mandatory

A refund is a separate record attached to an order. Each refund has its own amount, reason, method and status (pending → processing → refunded or failed). An order can be refunded several times, each time partially. Order cancellation is only the decision to end the order: a cancelled order does not mean the customer has their money back. The order's payment status has **no** `refunded` or `partially_refunded` value, because it only answers how far the customer has paid. The amounts refunded and being refunded are computed from the refund records. Merging the two axes would require combinations such as "deposit paid + partially refunded", and there can be more than one refund.

Refunds take two steps:

1. Someone with `order.cancel_paid` (owner, sales) cancels the order and proposes the refund amount.
2. Someone with `payment.refund` (owner, accountant) carries out the refund.

The project overview requires the refund permission to be granted explicitly. Separating the person who decides the cancellation from the person who moves the money is the minimum control.

The manual path must always work: the accountant transfers money outside the system, then records the bank transaction code, the transfer date and a note. The system does not store customers' account numbers. VNPAY's `refund` command is an extra. It refunds per original transaction, so a VNPAY refund must be attached to an original transaction, taking the latest one first. When VNPAY returns "processing", the system does **not** run a job calling `querydr`: the sandbox `querydr` is unreliable (ADR 0010), and refunds are few. The accountant checks the merchant portal and settles the outcome.

## Consequences

- When an order has an unfinished refund, the order list and the order page must compute the amounts received, refunded and being refunded. M7 reports also read from refund records, not from the payment status.
- Once real money runs and `querydr` works, a job tracking refund outcomes can be added without changing the model.
- The `refund` command on the VNPAY sandbox **does not work yet** (tried 2026-11-17). The sandbox returns `99 Unexpected error` for both full and partial refunds, even when signed with a wrong key, like `querydr` in ADR 0010. Therefore:
  - the adapter is checked only by unit tests, never against the real gateway;
  - in the sandbox, clicking "Hoàn qua VNPAY" (refund via VNPAY) ends in "failed", and the accountant switches to a manual refund.
- What is known about the `refund` command:
  - the signature uses HMAC-SHA512 like every command of version 2.1.0. The `querydr`/`refund` documentation only says `hashWithSecureType` and does not name the algorithm, so this is an inference, not verified;
  - the documentation gives no refund deadline and no limit on the number of partial refunds per transaction.
- Before running real money, ask VNPAY: the production endpoint, the signing algorithm of the transaction API, the refund deadline. Then try one real refund of a small amount.
