# 06: Warranty

**What to build:**
- Customers report a fault on a delivered order line, with a description and images.
- Staff see whether the product has a warranty commitment. Staff record milestones: customer's item received → sent to the brand or repaired → returned to the customer (tracking number), and the outcome.
- The outcome "replaced" or "refunded" creates a follow-up exchange or return request.

**Blocked by:** 05

**Status:** resolved

- [x] Migration: warranty milestone columns, the outcome (`repaired`, `replaced`, `rejected`, `refunded`) and an outcome note on `support_request`, with a milestone order check.
- [x] Creating a `warranty` request: one line of a `completed` order, quantity, description. Detail has `hasWarrantyCommitment`: the line's product has a commitment of type `warranty` (ADR 0005).
- [x] Recording milestones (`support.handle`), in order, otherwise 409. No milestone touches stock.
- [x] Outcome (`support.handle`):
  - `repaired` requires the item returned to the customer;
  - `rejected` requires a reason;
  - `replaced` creates an `exchange` request for the same variant, already accepted, linked to the warranty request (the old item counts as received at the warranty milestone; the warehouse only has to hand over);
  - `refunded` creates an accepted `return` request, linked to the warranty request.

  The warranty request becomes `resolved` (or `rejected`).
- [x] Web:
  - customers: a warranty form, milestones and outcome on the request page;
  - admin: a warranty block (no-commitment warning, milestones, outcome; confirmation before creating a follow-up request).
- [x] Tests:
  - the no-commitment warning;
  - milestones out of order give 409;
  - stock unchanged across milestones;
  - `replaced` and `refunded` create follow-up requests in the right state;
  - `rejected` without a reason gives 400.

Spec: "Rules" section (warranty), ADR 0005.

**Implementation decisions (2026-11-18):**
- Migration `20261117001100_support_warranty`:
  - enum `warranty_outcome`;
  - columns `warranty_received_at`, `warranty_sent_at`, `warranty_returned_at`, `warranty_return_carrier`, `warranty_return_tracking_number`, `warranty_outcome`, `warranty_outcome_note` on `support_request`;
  - `support_request_warranty_check`: milestones in order; the return to the customer has full shipping details; `repaired` requires returned; `rejected` requires a note; `replaced`/`refunded` require received; only for type `warranty`;
  - drops the condition "the exchange variant differs from the held variant" from `support_request_line_exchange_check`, since a warranty replacement exchanges to exactly the old variant. Customer-initiated exchanges are still blocked by `assertExchangeable`.
- The logic lives in `api/src/support/warranty.ts`.
- Creating a `warranty` request: the order is `completed` + `delivered`; exactly one line (by original variant), quantity ≤ the line's; the description is the first message. Records the variant the customer holds as for returns/exchanges. Warranty does not occupy the line's returnable/exchangeable quantity.
- No acceptance step is needed before recording milestones. `/decide` still works for warranty if staff want to send instructions first.
- Milestones (`POST …/:code/warranty-milestone`, `support.handle`): `received` → `sent` → `returned` (carrier + tracking number). Out of order, recording an existing milestone again, an outcome already set or a finished request gives 409. Each milestone adds a message for the customer; the first milestone moves `new` → `in_progress`; `returned` sends an email with the tracking number. Audit `support.warranty_milestone`. Stock is never touched.
- Outcome (`POST …/:code/warranty-outcome`, `support.handle`, once): locks the order before the request.
  - `repaired` requires the item returned to the customer;
  - `rejected` requires `note` (400), the request becomes `rejected`;
  - `replaced`/`refunded` require received; creates an `exchange` request (the same variant the customer holds, holding goods immediately; when short, 409 and nothing is created) or a `return` request (reason `defective`). The follow-up request is staff-created, `previousRequestId` points to the warranty request, already accepted, goods already received (the old item written off as damaged, not back into stock), `in_progress`, return window captured, not counted against the open request limit. The line must still be returnable/exchangeable, otherwise 409.
  - The warranty request becomes `resolved` (or `rejected`); a message and an email with the follow-up request number. Audit `support.warranty_outcome`.
- Views: `warranty` (milestones, return shipping, outcome, note) and `followUps` (number, type) for customers and staff; `hasWarrantyCommitment` for staff (filled in by the route: the line's product has a commitment of type `warranty`).
- Web:
  - customers: the type "Báo lỗi, bảo hành" (report a fault, warranty) in the form when the order has been delivered (choose product, quantity); the request page shows milestones, tracking number, outcome and follow-up requests;
  - admin: `AdminSupportWarrantyPanel` (no-commitment warning, milestones, return shipment form, an outcome showing only the choices valid at the current milestone, confirmation before recording, links to follow-up requests); audit labels.
- Test `api/test/support-warranty.test.ts` (6).
- Results: 6 new tests pass; the whole API suite 695/695. The UI has not been tried in a browser; E2E is in ticket 07.
