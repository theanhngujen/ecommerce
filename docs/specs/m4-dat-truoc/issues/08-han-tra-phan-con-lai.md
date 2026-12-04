# 08: Remaining balance reminder and overdue

**What to build:**
- Two days before the remaining balance deadline, the customer gets a reminder email. When overdue, the order is flagged "Quá hạn trả phần còn lại" (remaining balance overdue) but still holds its goods and can still be paid; no automatic cancellation, no forfeited deposit (M6).

**Blocked by:** 07

**Status:** resolved

- [x] Orders have a reminded time and `remainder_overdue_at`
- [x] An hourly pg-boss job: reminds `deposit_paid` orders whose goods have arrived, not yet reminded, with ≤ 2 days left; flags orders past `remainder_due_at` still `deposit_paid`, recording an order event. Idempotent
- [x] Paying the remaining balance after the deadline still works (ticket 07 clears the flag)
- [x] The customer order page shows the deadline and the overdue state
- [x] Tests (calling the job function directly with a future `now`, checking through HTTP): reminds exactly once within the window, does not remind orders whose goods have not arrived or that are `paid`; overdue sets the flag, no cancellation, goods still held; paying after the deadline gives `paid` and clears the flag; rerunning sends nothing more and records no more events

Spec: "Remaining balance deadline" section.

**Implementation decisions (2026-11-16):**
- Migration `20261116000400_remainder_deadline`: adds `order.remainder_reminded_at` and `remainder_overdue_at`, with the check `order_remainder_deadline_check` (only orders whose goods have arrived have these two columns). Compared against the schema on a temporary Postgres: no drift.
- `processRemainderDeadlines(deps, now)` (`api/src/preorders/deadlines.ts`), pg-boss job `remainder-deadlines` running `0 * * * *`:
  - Reminder: pre-orders `processing` + `deposit_paid`, goods arrived, not yet reminded, with `now < remainder_due_at <= now + 2 days` → write `remainder_reminded_at`, the `remainder_reminded` event, the "Nhắc trả phần còn lại đơn đặt trước #…" (remaining balance reminder for pre-order #…) email (amount, deadline in Vietnam time, order page link with a fresh token; a draft awaiting the business owner's approval).
  - Overdue: orders as above with `remainder_due_at <= now` and no flag yet → write `remainder_overdue_at`, the `remainder_overdue` event (`data.remainderDueAt`). No email, no cancellation, no release of goods.
  - Each order runs in its own transaction, locking the order `FOR UPDATE` (the same lock as `recordPayment`) then rechecking the conditions, so reruns or running concurrently with a customer payment give one result.
  - If the job stops long enough for an order to become overdue, it no longer reminds, only flags.
- `recordPayment`: the paid-in-full branch sets `remainder_overdue_at = null` (clearing the flag; this is what ticket 07 left). The history still keeps the `remainder_overdue` event.
- `OrderPreorder.remainderOverdueAt`. The customer order page: the remaining balance block turns yellow and says "Đã quá hạn trả phần còn lại (…). Hàng vẫn được giữ và bạn vẫn có thể trả …; shop sẽ liên hệ với bạn." (the remaining balance is overdue (…); the goods are still held and you can still pay …; the shop will contact you). The admin order page adds the text "Quá hạn trả phần còn lại". Labels for the two new events.
- Tests:
  - `api/test/preorder-deadlines.test.ts` (5 tests, checking the pg-boss schedule with SQL like `order-cancel.test.ts`);
  - `depositedPreorder` and the constants `DEPOSIT`, `REMAINING`, `paid` moved from the ticket 07 test into `api/test/support/preorder.ts` so both files share them.
  The whole API suite (48 files, 519 tests) and web tests (12) pass.
