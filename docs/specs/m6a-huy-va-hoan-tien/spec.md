# Spec: M6a — Cancelling paid orders, refunds, failed delivery

**Status:** resolved

Sources: `docs/project-overview.md` (sections 2, 5, 6.1, 9, 10, 11), the Out of Scope of spec M3 (`docs/specs/m3-mua-hang/spec.md`), M4 (`docs/specs/m4-dat-truoc/spec.md`) and M5 (`docs/specs/m5-ma-giam-gia/spec.md`), and the requirements session of 2026-11-17 (25 questions, the user accepted every proposal). M6 in the M0 → M8 roadmap is split in two: **M6a** (this spec) handles money and goods when an order does not reach the end; **M6b** handles returns after delivery, warranty and support requests, and builds on M6a. Architecture decisions: `docs/adr/0014-hoan-tien-la-truc-rieng.md` (new), `docs/adr/0010-vnpay-thay-zalopay.md`, `docs/adr/0013-hang-ve-chia-cho-don-dat-truoc-trong-phieu-nhap.md`.

## Problem Statement

After M5, the system can only cancel unpaid orders. Three everyday situations must all be handled outside the system, so the business loses track of money and goods:

- Paid or deposit-paid orders cannot be cancelled: the customer changes their mind, the supplier cannot deliver pre-ordered goods, or the customer misses the remaining balance deadline.
- Money refunded to customers is recorded nowhere. Looking at an order, nobody knows how much the customer was refunded, how, or whether it reached them. A Needs reconciliation item can only be closed as "Đã xử lý ngoài hệ thống" (handled outside the system).
- Orders with failed delivery hang in "processing": they cannot be redelivered, and goods the carrier returns cannot go back into stock.

## Solution

Sales staff can **cancel** a whole order that has received money (paid in full or deposit paid), when the goods have not been handed over to the carrier or when goods from a failed delivery have been received back at the warehouse. When cancelling, staff choose a reason and **propose a refund amount**. The default is everything received; staff may lower it (for example a **forfeited deposit** when the customer changes their mind) but must give a reason. Cancelling the whole order gives back the voucher redemption and releases the goods held; pre-order goods that have arrived move to the next waiting order.

A **refund** is a separate record, tracked until it has an outcome (ADR 0014). The accountant carries out the refund in one of two ways:

- a manual bank transfer, then recording the bank transaction reference;
- sending VNPAY's `refund` command for the original transaction.

Customers get an email when a paid order is cancelled and when the money has been refunded. The customer's order page shows each refund. Needs reconciliation items can be resolved with a refund.

When a pre-order campaign cannot get its goods, one action cancels every deposit-paid order still waiting for goods and creates a full refund for each.

For orders with failed delivery, warehouse staff have two choices:

- **redeliver**: a new tracking number;
- **return to stock**: each line goes back into stock, or is written off as damaged/lost.

## User Stories

### Customers

1. As a customer, when my paid order is cancelled, I want an email stating the reason and the amount to be refunded, to know what will happen.
2. As a customer, I want the order page (through the lookup link or my account) to show the cancelled order, the reason, and each refund with its status (refunding, refunded), so I do not have to call.
3. As a customer, I want an email when a refund is complete, so I know to check my account.
4. As a pre-order customer, when the business cannot get the goods, I want my order cancelled and my deposit refunded in full.
5. As a customer, when an order with a voucher is cancelled, I want to be able to use that code again for my next order.
6. As a customer, when delivery fails, I want it redelivered without placing a new order.

### Sales staff

7. As sales staff, I want to cancel a paid or deposit-paid order when the goods have not been handed over, choosing a reason (changed mind, remaining balance overdue, supply failed, delivery failed, other).
8. As sales staff, when cancelling I want to see the amount received and propose a refund amount, defaulting to everything; lowering it requires a reason, so decisions to forfeit a deposit or deduct fees are recorded.
9. As sales staff, I want the "supply failed" reason to always refund in full.
10. As sales staff, I want to cancel an order with failed delivery after the warehouse has received the goods back.
11. As sales staff, when a pre-order campaign cannot get its goods, I want to cancel in one go every deposit-paid order of the campaign whose goods have not arrived, each with a full refund and an email to the customer.
12. As sales staff, when I cancel a pre-order whose goods have arrived, I want those goods to go to the next waiting order in deposit order, to keep the promise to later depositors.
13. As sales staff, when I cancel a pre-order whose goods have not arrived, I want its allocation given back to the campaign.

### Warehouse staff

14. As warehouse staff, for an order with failed delivery, I want to record one redelivery with a carrier and a new tracking number.
15. As warehouse staff, I want to record returned goods per line: how many go back into stock and how many are damaged or lost, so stock matches the goods actually held.
16. As warehouse staff, after the goods have come back, I want to be able to redeliver if the customer still wants them, with the system holding goods for the order as when it was placed.

### Accountant, business owner

17. As the accountant, I want the order list to have a "refund not complete" filter.
18. As the accountant, I want to carry out a refund with VNPAY's refund command, or record a manual bank transfer (bank transaction reference, transfer date, note).
19. As the accountant, when VNPAY answers "processing", I want to mark the refund succeeded or failed myself after checking the merchant portal.
20. As the accountant, when a refund fails, I want to recreate it.
21. As the accountant, I want to resolve a Needs reconciliation item (money arriving after cancellation, overpayment, amount mismatch) by refunding that amount.
22. As the accountant, I want order detail to show received, refunded and refunding amounts, so I never refund too much.
23. As the business owner, I want the person who decides to cancel (sales) and the person who sends money (accountant) to hold different permissions.
24. As the business owner, I want every cancellation, refund, redelivery and return to stock action in the audit log.

## Implementation Decisions

### Cancelling orders that have received money

- Cancellable when: the order is `processing`, payment is `deposit_paid` or `paid`, and fulfillment is `not_prepared`, `preparing` or `returned` (new, see failed delivery). Otherwise 409. Not cancellable after `handed_over` or `delivered`, nor at `failed` before the warehouse has recorded the goods coming back.
- Cancellation is always the whole order. `cancel_reason` is `staff` as in M3. Orders gain `cancel_cause` (enum `changed_mind`, `remainder_overdue`, `supply_failed`, `delivery_failed`, `other`) and `cancel_note`, present if and only if the order was cancelled after receiving money (DB check).
- In one transaction through `audited()` (action `order.cancel_paid`):
  1. lock the order `FOR UPDATE` (reusing `lockForTransition`);
  2. release the goods held:
     - in-stock goods use `releaseStock`;
     - for a pre-order with `reserved_quantity > 0`, that quantity is redistributed to the waiting pre-orders for the same variant in deposit order, by the same rules as `planArrivals`/`applyArrivals` (ADR 0013); the rest becomes in-stock goods. A waiting order that thereby becomes complete counts as arrived, as with a stock receipt: a remaining balance deadline and the "Hàng đã về" (goods arrived) email.
     - a `returned` order holds no goods;
  3. set the order `cancelled`, `cancelled_at`, `cancel_cause`, `cancel_note`; add an order event;
  4. create **one** `pending` refund for the proposed amount, if that amount > 0;
  5. queue the "Đơn đã hủy" (order cancelled) email to the customer.
- The proposed amount lies in [0, **refundable amount**]:
  - by default it equals the refundable amount;
  - when lower, `cancel_note` is required (400 if missing);
  - with `cancel_cause = supply_failed` it must equal the refundable amount (400 otherwise).
- An order's **refundable amount** = the sum of the order's `payment_transaction.amount` − the sum of refunds not in status `failed`.
- The voucher redemption frees itself, since redemptions count non-`cancelled` orders (M5). The campaign allocation frees itself too, since allocations count non-cancelled orders (M4). No extra code for these two, only tests.
- Cancelling unpaid orders (M3/M4) keeps its endpoint, permission and behaviour.

### Bulk cancellation when a campaign cannot get its goods

- `POST /api/admin/preorder-campaigns/:id/cancel-unsupplied` (needs both `order.cancel_paid` and `preorder.manage`, the body has a required `note`). In one transaction:
  1. close the campaign if it is open;
  2. cancel every order of the campaign that is `processing` + `deposit_paid` with no goods arrived (`arrived_at` empty), with `cancel_cause = supply_failed` and a full refund;
  3. goods partly held for these orders become in-stock goods, not redistributed to any order in the campaign;
  4. queue an email for each customer.
- Orders whose goods have arrived or that are paid in full are not cancelled by this action. The result returns the list of cancelled order numbers. The audit log records one entry for the action and one per order.

### Refunds (ADR 0014)

- Table `refund`:
  - id, `order_id`;
  - `amount` (> 0);
  - `origin` (`cancellation`, `reconciliation`, `retry`), with the reconciliation item id or the id of the failed refund being recreated;
  - `status`: `pending` → `processing` → `succeeded`, or `failed`;
  - `method`: `vnpay` or `manual`, empty while `pending`;
  - `payment_transaction_id`: only for `vnpay`;
  - for `manual`: `bank_reference`, `transferred_on`;
  - `note`;
  - `gateway_payload` (JSONB);
  - creator, executor, settler;
  - `created_at`, `completed_at`.
- DB checks: `method` is present if and only if not `pending`; `payment_transaction_id` is present if and only if `method = vnpay`; `completed_at` is present if and only if `succeeded` or `failed`.
- The sum of an order's non-`failed` refunds never exceeds the total received. Checked at the application layer under the order's `FOR UPDATE` lock, like every other place that writes money.
- **Manual execution** (`payment.refund`): `pending` → `succeeded` in one step, with `bank_reference`, `transferred_on`, an optional note. The system does not store the customer's account number.
- **Execution through VNPAY** (`payment.refund`):
  - The system splits the amount across the order's VNPAY transactions, newest first. Each transaction takes at most its unrefunded part.
  - If it must be split across several transactions, the `pending` refund is split into several records, one per transaction, in the same transaction before calling the gateway.
  - Call `refund`: type `02` for a full refund of the transaction, `03` for a partial one; `vnp_CreateBy` is the staff id, not the email.
  - Outcome:
    - `00` with transaction status `00` → `succeeded`;
    - `00` with `05`/`06`, or code `94` → `processing`;
    - other codes → `failed`, storing the reason.
  - No tracking job. The accountant marks `processing` → `succeeded` or `failed` by hand, with a required note.
  - Transactions not from VNPAY (for example source `simulator` on the deployment) can only be refunded manually.
- **Recreating** (`payment.refund`): from a `failed` refund, create a new `pending` refund with an amount ≤ the failed one and ≤ the refundable amount. `origin = retry`.
- The "Đã hoàn tiền" (refunded) email is sent when a refund moves to `succeeded`.
- `PaymentGateway` gains `refund(...)`, returning `succeeded | processing | rejected` with a payload.
  - `InMemoryPaymentGateway` lets tests preset the outcome.
  - `SimulatorPaymentGateway` picks the outcome by the amount's last digit: `1` → `processing`, `2` → `rejected`, otherwise → `succeeded`.
  - The VNPAY adapter signs in the field order of the `querydr&refund` documentation (recheck the hash algorithm on VNPAY's algorithm-change page when doing the ticket).
  - VNPAY's production endpoint and refund window are not in the sandbox documentation: the VNPAY ticket records them when checked.
- **The order's payment status does not change** (ADR 0014). Order detail in the admin and on the customer page also returns `received`, `refunded` (sum of `succeeded`), `refunding` (sum of `pending` + `processing`) and the list of refunds. Customers see only the amount, status (refunding, refunded) and date, not internal notes or bank references.

### Reconciliation

- Add the resolution `refunded` for Needs reconciliation items (`payment.reconcile`): create a `pending` refund, `origin = reconciliation`, for the item's amount, then close the item with `resolution = refunded`. The refundable amount is checked as above. Audit action `reconciliation.refund`.
- The two old resolutions stay.

### Failed delivery

- Fulfillment status gains `returned` (goods received back). New edges:
  - `failed` → `handed_over` (**redeliver**);
  - `failed` → `returned` (**return to stock**);
  - `returned` → `not_prepared` (**redeliver from the warehouse**);
  - `returned` → cancel the order as above.
- **Redeliver** (`order.fulfill`): enter a carrier and a new tracking number, a new `handed_over_at`. The old tracking number remains only in the order events and audit. No stock change, no extra charge, no email.
- **Return to stock** (`order.fulfill`):
  - For each order line, enter the quantity back into stock and the quantity damaged/lost; the two must sum to the line's quantity (400 otherwise).
  - The quantity back into stock goes through `changeStock` with a new movement kind `return`, the ledger line pointing to the order (changing the check `stock_movement_order_check` to `kind IN ('sale', 'return')`).
  - Damaged/lost goods are not recorded in the ledger, since they left stock at handover. These quantities are stored on the order line (`returned_quantity`, `written_off_quantity`) for M6b and M7 to read.
  - The order is not cancelled, no refund.
- **Redeliver from the warehouse** (`order.fulfill`):
  - Hold goods again for every line as at checkout (`reserveStock`); if not enough, 409. Clear the carrier, tracking number and `handed_over_at`, then the order goes through the preparing → handover flow again as in M3.
  - Pre-orders work the same way: the goods became in-stock goods on return to stock, so they are held from stock like an in-stock order.
- The check `order_handover_check` adds `returned` to the *not handed over* group (no carrier and no tracking number).

### Permissions

- New: `order.cancel_paid` (owner, sales) for cancelling orders that have received money and for bulk cancellation. New: `payment.refund` (owner, accountant) for executing, settling and recreating refunds.
- Cancelling unpaid orders still needs `order.fulfill` as in M3. Redeliver, return to stock and redeliver from the warehouse need `order.fulfill`. Resolving reconciliation with a refund needs `payment.reconcile`.
- Audit actions: `order.cancel_paid`, `preorder_campaign.cancel_unsupplied`, `refund.execute_manual`, `refund.execute_vnpay`, `refund.settle`, `refund.retry`, `reconciliation.refund`, `order.redeliver`, `order.return_to_stock`, `order.restock_redeliver`.

### Admin API

- `POST /api/admin/orders/:code/cancel-paid` with body `{ cause, refundAmount, note? }`.
- `POST /api/admin/orders/:code/redeliver`, `/return-to-stock`, `/restock-redeliver`.
- `POST /api/admin/refunds/:id/manual`, `/vnpay`, `/settle` (`succeeded` or `failed` + note), `/retry`.
- `POST /api/admin/reconciliation/:id/refund`.
- `POST /api/admin/preorder-campaigns/:id/cancel-unsupplied`.
- The order list gains the filter `refund=open`: has a `pending` or `processing` refund.

### Email

Two new emails, following the existing email templates:

- **Order cancelled**: order number, the reason as phrased for customers, the amount to be refunded (or no refund, with a reminder of the pre-order policy), an invitation to get in touch.
- **Refunded**: order number, amount, date.

No email on failed delivery or redelivery. Content confirmed unchanged (2026-11-23).

### Web

- **Customers:** the order page (token and account) shows the cancelled order with its reason, and a "Hoàn tiền" (refunds) block (received, each refund: amount, refunding or refunded, date). No new buttons for customers.
- **Admin, order detail:**
  - A "Hủy đơn" (cancel order) button for orders that have received money (with `order.cancel_paid`), opening a dialog: reason, amount received, a refund amount field defaulting to everything, a note required when lowered, confirmation.
  - A "Hoàn tiền" block listing refunds; with `payment.refund` it has the buttons "Hoàn qua VNPAY" (refund via VNPAY), "Ghi chuyển khoản" (record bank transfer), "Đánh dấu đã hoàn/thất bại" (mark refunded/failed), "Tạo lại" (recreate).
  - `AdminFulfillmentPanel` at `failed` has "Giao lại" (redeliver) and "Nhận hàng hoàn về" (return to stock, a per-line form); at `returned` it has "Giao lại từ kho" (redeliver from the warehouse).
- **Admin, order list:** a "Hoàn tiền chưa xong" (refund not complete) filter.
- **Admin, reconciliation page:** a "Hoàn tiền" (refund) button.
- **Admin, pre-order campaign detail:** a "Hủy các đơn chờ hàng (không nhập được)" (cancel waiting orders, supply failed) button, with a confirmation dialog stating the number of orders to be cancelled and the total to be refunded.

## Testing Decisions

- Tests check external behaviour through HTTP as in M3–M5, on a real Postgres, with an in-memory fake payment gateway. Prior art: the `admin-orders` cancel/fulfill tests, `reconciliation.test.ts`, the `preorder-arrivals` tests, `preorder-deposit.test.ts`, the `vouchers` tests. The VNPAY `refund` adapter has its own unit tests for the signature and response code mapping, like the existing payment adapter.
- E2E:
  - staff cancel a paid in-stock order, then the accountant records a bank transfer; the customer's order page shows refunded;
  - an order with failed delivery → return to stock → cancel → refund through the simulated gateway.
  - Add bulk cancellation of a pre-order campaign if it can rerun on the same stack (unlike the `preorder.spec` note in M5).
- Behaviours that must be tested:
  - **Cancelling orders that have received money:** exactly the allowed states, otherwise 409; held goods are released; the voucher redemption is freed; the campaign allocation is freed; a refund amount > refundable amount gives 400; a refund amount < default without a note gives 400; `supply_failed` with a refund amount other than the refundable amount gives 400; a refund amount of 0 creates no refund; missing `order.cancel_paid` gives 403; sales can cancel, warehouse cannot; two concurrent cancel requests give exactly one success.
  - **Redistributing pre-order goods:** cancelling an arrived order moves the goods to the next waiting order in deposit order; when that order becomes complete it gets a deadline and an email; with no waiting order they become in-stock goods; partial holds are split correctly.
  - **Bulk cancellation:** only deposit-paid orders not yet arrived are cancelled; arrived and fully paid orders are unchanged; each order has a full refund; the campaign is closed; missing either permission gives 403.
  - **Refunds:** manual `pending` → `succeeded`; VNPAY with each outcome of the fake gateway; splitting newest transaction first when a pre-order has two transactions; never refunding beyond a transaction's unrefunded part; settling `processing`; recreating from `failed`; the non-`failed` total never exceeds received even with two concurrent requests; email on `succeeded`; missing `payment.refund` gives 403; sales cannot execute.
  - **Reconciliation:** resolving with a refund creates the right amount and closes the item; a closed item gives 409.
  - **Failed delivery:** redeliver changes the tracking number, not stock; return to stock writes `return` to the ledger for exactly the quantity back into stock, not for damaged/lost; a wrong sum gives 400; redeliver from the warehouse holds goods again or gives 409 when short; cancelling at `failed` gives 409, at `returned` it works and releases no goods.
  - **Customers:** the order page shows the cancellation reason and the refunds, without exposing internal notes or bank references.
  - **Migration:** old orders satisfy the new checks.

## Out of Scope

- Returns after delivery, warranty requests, customer support requests, partial refunds for a delivered line (M6b).
- Customers cancelling or requesting cancellation of a paid order themselves (M6b, through support requests).
- Cancelling part of an order.
- A job tracking refund outcomes through `querydr`; automatic refunds without the accountant.
- The system computing forfeited deposits by rule; automatically cancelling orders whose remaining balance is overdue.
- Charging extra for redelivery; claiming compensation from carriers.
- Storing customers' bank account numbers.
- Refund and cancellation rate reports (M7).

## Further Notes

- GLOSSARY: revise **Order cancellation** (no longer limited to unpaid orders; only staff cancel orders that have received money; no partial cancellation) and **Redemption** (given back on cancellation both before and after payment). Add **Refund**, **Forfeited deposit**, **Failed delivery**, **Redelivery**, **Return to stock**.
- The 2026-11-17 session settled:
  - splitting M6 into M6a and M6b;
  - refunds separate from order cancellation;
  - manual first, VNPAY as an extra;
  - only staff cancel paid orders, no cancellation after handover;
  - cancel the whole order, refund possibly partial;
  - staff decide forfeited deposits by reason; "supply failed" refunds in full;
  - redelivery and return to stock;
  - give back the voucher redemption when cancelling the whole order;
  - refunds in two steps (sales propose, the accountant executes);
  - VNPAY refunds per transaction, newest first;
  - no `querydr` job;
  - no new payment status;
  - full refund by default, lowering requires a reason;
  - released pre-order goods go to the next waiting order;
  - reconciliation resolved with a refund;
  - email on cancellation and when the refund is complete;
  - permissions `order.cancel_paid` and `payment.refund`;
  - cancelling after failed delivery must wait for the goods to come back;
  - allocation given back to the campaign;
  - bulk cancellation when supply fails;
  - no stored account numbers;
  - ADR 0014;
  - redelivery charges nothing extra;
  - the simulated gateway supports refunds.
- When writing the spec, one detail was added beyond the session: goods recorded as "damaged/lost" at return to stock are **not** written to the stock ledger, since they left stock at handover. Only the quantity back into stock is recorded.
- **Confirmed (2026-11-23, the user deciding for the business owner): keep the figures and content below as they are.**
  1. The content of the two emails: order cancelled, and refunded.
  2. The forfeited deposit for each reason, written into the pre-order policy page (`chinh-sach-dat-truoc`).
  3. Whether the shipping fee is deducted from the refund when delivery fails through the customer's fault.
- To check when doing the VNPAY ticket: the hash algorithm of the `refund` command, the production endpoint, the refund window, whether several partial refunds are allowed on one transaction, and whether the sandbox runs `refund`. If the sandbox cannot run it, record that in ADR 0014 and keep the manual path.
