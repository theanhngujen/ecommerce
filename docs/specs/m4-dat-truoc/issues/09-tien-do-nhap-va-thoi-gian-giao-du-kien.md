# 09: Telling customers when the expected delivery time changes

**What to build:**
- When staff change a campaign's expected delivery time, every deposit-paid customer whose goods have not arrived gets an email stating the old and new times. The customer order page always shows the campaign's current expected delivery time, next to the time at order.

**Blocked by:** 05

**Status:** resolved

- [x] Editing a campaign (ticket 02) that changes "from date" or "to date" → in the same transaction, queue an email for each order of the campaign that is `deposit_paid` without `arrived_at`. The order event records the old and new times
- [x] Other changes (allocations, closing deadline, supply status, note) send no email
- [x] The order page (customer and admin): the campaign's current expected delivery time, and the time at order if different
- [x] HTTP tests: changing the time sends exactly one email per deposit-paid order not yet arrived; orders awaiting deposit, arrived orders, cancelled orders get none; editing another field sends nothing; saving the same time sends nothing

Spec: "Pre-order campaigns", "Email" sections.

**Implementation decisions (2026-11-16):**
- No migration.
- `notifyDeliveryChange(tx, mail, campaignId, { before, after, staffId })` (`api/src/preorders/delivery.ts`), called in the campaign edit transaction (`PATCH /api/admin/preorder-campaigns/:id`) when `deliveryFrom` or `deliveryTo` actually changes:
  - orders notified: in the campaign, `processing` + `deposit_paid`, no `arrived_at`;
  - for each order: a `delivery_changed` event (actor is the staff member, `data.before` / `data.after`), the email "Thời gian giao dự kiến của đơn đặt trước #… đã thay đổi" (the expected delivery time of pre-order #… has changed; before / now, order page link with a fresh token; a draft awaiting the business owner's approval).
  Resending the same dates does not count as a change (ticket 02's "nothing changed, nothing written" mechanism), so no email is sent. The `preorder.campaign.update` audit also has `notifiedOrders` when orders were notified. `adminPreorderCampaignRoutes` also takes `mail`.
- The order keeps the promise made at order time (`deliveryFrom`/`deliveryTo`). `ORDER_VIEW_INCLUDE` adds `preorderCampaign` (the two delivery dates), and `OrderPreorder` gains `currentDeliveryFrom`/`currentDeliveryTo`, the campaign's current time. The customer order page shows the current time, with "(đã đổi; lúc đặt là …)" (changed; at order it was …) when different; the admin order page has a similar expected delivery line.
- **Fixed an email bug dating from M3** (`api/src/jobs/jobs.ts`): several emails enqueued in one transaction produce only one NOTIFY (Postgres merges identical NOTIFYs), so the `send-email` worker took one email then waited for the periodic poll, 30 seconds by default for a queue with notify. This also affected stock receipts that complete several orders at once (ticket 06). Fixed with `notifyPollingIntervalSeconds: 2` for this worker; it still takes emails one at a time, so a failing email retries only itself. This ticket's test found the bug (after 10 seconds the second email was still missing) and is now its regression test.
- Tests: `api/test/preorder-delivery.test.ts` (3 tests) builds a campaign with every kind of order: arrived, two deposit-paid waiting orders, awaiting deposit, cancelled. The whole API suite (49 files, 522 tests) and web tests (12) pass.
