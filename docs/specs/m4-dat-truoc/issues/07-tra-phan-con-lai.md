# 07: Paying the remaining balance

**What to build:**
- A pre-order whose goods have arrived has a "Trả phần còn lại" (pay remaining balance) button on the order page (by token and in the account). The customer pays through VNPAY; on success the order is paid in full and joins the packing list like an in-stock order. A failed payment can be retried, the order is not cancelled.

**Blocked by:** 06

**Status:** resolved

- [x] `POST /api/orders/:code/pay-remainder?token=…` and `POST /api/account/orders/:code/pay-remainder`: only when the order is `deposit_paid` and its goods have arrived, otherwise 409. Each call creates a new `remainder` link for the remaining balance, with a 15-minute expiry. An expired link leaves the order unchanged
- [x] The recording function: a `remainder` transaction exactly equal to the remaining balance for a `deposit_paid` order whose goods have arrived → `paid`, clears the overdue flag if set, M3's "payment received" email. Paying before the goods arrived or when already `paid` → reconciliation (`extra_payment`); a mismatched amount → `amount_mismatch`
- [x] A per-IP rate limit for `pay-remainder` (using `enforceRateLimits`)
- [x] Packing, handover and delivery of a `paid` `preorder` order reuse M3 (subtracting `on_hand` and `reserved`, recording `sale`)
- [x] Web: the button on `OrderView`, the result page reuses M3
- [x] HTTP tests: before the goods arrive 409; the link has the right amount; a successful payment → `paid` and packable; paying twice → reconciliation; a mismatched amount → reconciliation; an expired link leaves the order unchanged; handing over a pre-order subtracts the right stock and reserved

Spec: "Payments" section.

**Implementation decisions (2026-11-16):**
- No migration.
- `createRemainderLink` (`api/src/preorders/remainder.ts`):
  - locks the order `FOR UPDATE`; only `processing` + `deposit_paid` pre-orders with `arrived_at` can get a link, otherwise 409 ("không có phần còn lại cần trả", nothing left to pay, or "hàng chưa về đủ", goods not fully arrived);
  - each call creates a new `remainder` link through `createOrderPaymentLink`, amount = total − deposit, expiring after `RESERVATION_MINUTES` (15) minutes;
  - no job handles expired links, the order stays as it is.
  - What ticket 01 left (the `vnp_TxnRef` id is only unique to the second): two clicks in the same second collide on the unique `payment_link.gateway_reference`, so that error is caught and returns 409 "Vừa tạo link thanh toán, vui lòng thử lại sau vài giây" (a payment link was just created, please retry in a few seconds).
- Routes:
  - `POST /api/orders/:code/pay-remainder?token=…`: whoever holds the lookup link can pay, like cancelling an order awaiting payment; returns `token: null`;
  - `POST /api/account/orders/:code/pay-remainder`: another customer's order is 404. This route **issues an extra lookup token** (only its hash stored) and returns it in the response, so the result page `/don-hang/:code?ket-qua=1` (which reads the token from sessionStorage) can open the order when the gateway sends the customer back.
  Both use the new limit `payRemainderPerIp` (10 per hour per IP, provisional).
- `recordPayment` extracts `awaitedPayment(order)`: the payment the order is waiting for is `full` (an in-stock order awaiting payment), `deposit` (a pre-order awaiting deposit) or `remainder` (a deposit-paid pre-order whose goods have arrived, amount = total − deposit).
  - When the total of transactions with the right purpose equals exactly the amount due, the order moves one step; the remaining balance → `paid`, the `paid` event, M3's "payment received" email.
  - Reconciliation reasons: the order awaits the transaction's purpose but the amount does not match → `amount_mismatch`; the order awaits nothing (remaining balance paid before the goods arrived, or paid twice) → `extra_payment`; a cancelled order → `paid_after_cancel`. M3's cases give the same results as before.
- "Clear the overdue flag if set": the overdue flag only arrives in ticket 08, so ticket 08 will hook clearing the flag into this `paid` branch.
- Packing, handover and delivery of `paid` pre-orders reuse M3 with no change: handover releases `reserved_quantity` (ticket 06), and the test checks stock, the held quantity and the `sale` ledger line.
- Web:
  - `OrderView` has a block "Hàng đã về. Vui lòng trả phần còn lại … trước …" (goods arrived; please pay the remaining … before …) with a "Trả phần còn lại" button (emit `payRemainder`, prop `payingRemainder`); a line "Hàng đã về đủ lúc …" (all goods arrived at …) replaces the deadline at the bottom of the page;
  - the token order page calls the token route then remembers the token; the account order page calls the account route then remembers the issued token; both redirect to `checkoutUrl`;
  - the result page shows "Chưa nhận được thanh toán … Kiểm tra lại" (payment not yet received … check again) also when the goods have arrived but the remaining balance has not been received.
- Tests: `api/test/preorder-remainder.test.ts` (8 tests). The whole API suite (47 files, 514 tests) and web tests (12) pass.
- **Not yet viewed in a browser.**
