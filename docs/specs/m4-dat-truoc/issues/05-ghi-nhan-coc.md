# 05: Recording the deposit

**What to build:**
- When the customer pays the deposit successfully, the pre-order becomes deposit paid (`deposit_paid`) and processing, and the customer gets a confirmation email. A mismatched or late deposit lands on the Needs reconciliation list, and the accountant can restore the order if the campaign still has allocations. Deposit-paid orders cannot be cancelled.

**Blocked by:** 04

**Status:** resolved

- [x] Payment status gains `deposit_paid`. Edges of a `preorder` order: `unpaid` → `deposit_paid` → `paid`; `standard` orders never pass through `deposit_paid`
- [x] The payment recording function: a `preorder` order at `pending_payment` with a `deposit` transaction exactly equal to the deposit → `deposit_paid` + `processing`, records `deposit_paid_at`, clears `reserved_until`, queues the "deposit received" email (deposit, remaining balance, expected delivery time, lookup link). Other cases go to reconciliation with the existing reasons. Still idempotent
- [x] The expiry job does not cancel deposit-paid orders (querying the gateway first as in M3)
- [x] Restoring a cancelled `preorder` order from reconciliation: the amount exactly equals the deposit and the campaign still has enough allocations (the campaign need not be open) → `deposit_paid`, `deposit_paid_at` = restore time; not enough allocations gives 409
- [x] Cancelling a `deposit_paid` order (customer by token, account, staff) all give 409
- [x] The customer and admin order pages show "Đã cọc" (deposit paid) as distinct from "Đã trả đủ" (paid in full), with the remaining balance
- [x] HTTP tests: an IPN with the right amount → `deposit_paid`, the email once, a repeated IPN records once; a mismatched amount → reconciliation, the order still awaits deposit; a deposit after cancellation → reconciliation; restore works and with no allocations left gives 409; cancelling a deposit-paid order 409; a deposit-paid order cannot be packed (fulfillment needs `paid`)

Spec: "The order model", "Payments" sections.

**Implementation decisions (2026-11-16):**
- Two migrations:
  - `20261116000100_payment_status_deposit_paid`: only `ALTER TYPE … ADD VALUE 'deposit_paid' BEFORE 'paid'`, since a new enum value cannot be used in the same transaction;
  - `20261116000200_order_deposit_paid_at`: the column `deposit_paid_at`, a plain index (Prisma cannot represent an index with `WHERE`), and the check `order_deposit_paid_check`. Under this check, in-stock orders are never `deposit_paid` and have no deposit time; pre-orders have a deposit time if and only if they are `deposit_paid` or `paid`.
  Compared against the schema on a temporary Postgres: no drift.
- `recordPayment`: each order kind is settled by the total of payments **with the right purpose**: in-stock orders by `full` = total, pre-orders by `deposit` = deposit.
  - When the deposit is complete: the order becomes `processing` + `deposit_paid`, `deposit_paid_at = now()` (server time, not the gateway's, so ticket 06's allocation order is stable), clears `reserved_until`, closes old mismatch items (`settled_by_payment`), records the `deposit_paid` event, queues the "Đã nhận tiền cọc đơn đặt trước #…" (deposit received for pre-order #…) email (a draft awaiting the business owner's approval).
  - Reconciliation reason: a payment arriving when `paymentStatus` is not `unpaid` (deposit paid or paid in full) is `extra_payment`, until ticket 07 adds the remaining balance flow.
  - The result gains `deposit_paid`; the IPN returns `00` as for `paid`.
- A payment through an unknown link (unknown id) still counts as `full`, as in ticket 01. For a pre-order, such a payment falls into `amount_mismatch`. This cannot happen with real VNPAY, since the link id is exactly the IPN's `vnp_TxnRef`.
- `restoreOrder` for a cancelled pre-order:
  - compares the total of `deposit` payments with the deposit;
  - takes the allocation back: locks the allocation row `FOR UPDATE`, allocations used plus the order's quantity must not exceed the allocation, the campaign need not be open;
  - holds no goods;
  - the order becomes `deposit_paid` with `deposit_paid_at` = restore time, so it does not jump ahead of people who paid deposits while the order was cancelled;
  - sends the deposit received email.
  No allocations left gives 409. In-stock orders now also only add `full` payments when comparing totals (old transactions are all `full`).
- Cancelling deposit-paid orders: `cancelInTransaction` already returned `not_pending` for `processing` orders, so only the 409 message changed to "Đơn đã thanh toán hoặc đã cọc, không hủy được" (the order is paid or deposit paid and cannot be cancelled). The expiry job skips deposit-paid orders for the same reason.
- Packing still needs `paid` (M3's `lockForTransition`), so deposit-paid orders get 409.
- `OrderPreorder` gains `depositPaidAt`. The payment label for `deposit_paid` is "Đã cọc", the event label "Đã nhận tiền cọc" (deposit received). The admin order detail page has two money lines, deposit (with its time) and remaining balance. The customer order page already had them since ticket 04.
- Tests: `api/test/preorder-deposit.test.ts` (10 tests). The IPN test changes the deposit link id to the `vnp_TxnRef` form with `prisma` to build the state the real gateway returns; the other tests go through `refresh=1`. The whole API suite (45 files, 499 tests) passes locally; once `reconciliation.test.ts` failed at Docker Desktop's `CREATE DATABASE … TEMPLATE` step, and passed on rerun.
