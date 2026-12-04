# 05: Exchanges

**What to build:**
- Customers can exchange to another variant of the same product at the same price (ADR 0015).
- When staff accept, the new goods are held immediately. The warehouse receives the old goods first, then hands over the new goods with a tracking number.
- Exchange requests whose old goods have not arrived after 14 days are flagged for staff.

**Blocked by:** 04

**Status:** resolved

- [x] Migration:
  - `support_request_line` gains the variant to exchange to and the quantity held;
  - `support_request` gains the exchange shipment (carrier, tracking number, handover time) and the time the overdue flag was set.
- [x] Creating an `exchange` request:
  - as for returns (ticket 04: quantity, return window);
  - the variant to exchange to must be of the same product, different from the variant the customer holds, on sale, with a current price equal to the line's price, and in stock. Otherwise 409 with the reason, so the customer can choose a return instead.
- [x] Acceptance: recheck the conditions then `reserveStock` the new variant, 409 when short. Rejection, or finishing the request before shipping: release the hold.
- [x] Receiving the old goods uses ticket 04's function.
- [x] Handing over the exchange (`order.fulfill`):
  - only after the old goods have been received; before that, 409;
  - `changeStock` with kind `sale` (takes from stock, releases the hold), pointing to the order and the request;
  - stores the carrier and tracking number; the request becomes `resolved`;
  - an email to the customer with the tracking number.
- [x] The variant the customer holds for a line = the exchange-to variant of the latest shipped exchange, or else the original variant. Further returns or exchanges and receiving goods all use this variant.
- [x] A daily job flags accepted `exchange` requests whose goods have not arrived after 14 days. No automatic cancellation. The admin list has a filter for this flag.
- [x] Web:
  - customers: an exchange form (choose line, quantity, variant to exchange to; only exchangeable variants shown);
  - the request page shows the exchange's tracking number;
  - admin: an exchange block (accept, receive the old goods, handover form, overdue flag).
- [x] Tests:
  - cannot be sent when the variant has a different price, another product, is discontinued or out of stock;
  - acceptance holds goods; not enough to hold gives 409;
  - handing over before receiving the old goods gives 409;
  - handing over takes from stock, recording `sale` pointing to the order and the request;
  - rejection releases goods;
  - the job flags after 14 days;
  - returning after an exchange: receives the exchanged variant, refunds at the original line's price.

Spec: "Rules" section (exchange), ADR 0015.

**Implementation decisions (2026-11-18):**
- Migration `20261117001000_support_exchanges`:
  - `support_request_line.held_variant_id` (the variant the customer holds at submission, required; old rows filled with the original variant), `exchange_variant_id`, `reserved_quantity` (0..quantity; 0 with no exchange variant; the exchange variant differs from the held variant);
  - `support_request.exchange_carrier`, `exchange_tracking_number`, `exchange_handed_over_at` (the three columns go together, only after goods received, only for type `exchange`), `exchange_overdue_at`.
- The logic lives in `api/src/support/exchanges.ts`; `returns.ts` and `support.ts` call into it.
- **The variant the customer holds** is written to the line at submission (`heldVariants`: the exchange-to variant of the latest shipped exchange, or else the original variant). Receiving goods uses this column, without recomputing. Customers still choose lines by the order line's original variant.
- `returnableQuantities` does not count exchange requests whose new goods have shipped: the customer holds that quantity again, so it can be returned or exchanged further. Unshipped exchanges still occupy the line.
- Creating an `exchange` request: as for returns (order delivered, returnable/exchangeable quantity, return window captured), no reason; each line has `toVariantId`. `assertExchangeable` checks in order: same product → different from the held variant → in the published version → same price as the line (current price = line price) → on hand − held ≥ quantity exchanged. Failing gives 409 with a customer-facing sentence (a different price suggests returning and placing a new order).
- Acceptance (`/decide`): recheck each line then `reserveStock`; when short 409, the whole transaction rolls back so nothing is held and the request still awaits a decision.
- Closing an unshipped exchange request (reply with status `resolved`/`rejected`): `releaseExchange` releases the held quantity. Rejection at the decision step holds nothing yet, so there is nothing to release.
- Handover (`POST /api/admin/support-requests/:code/exchange-ship`, `order.fulfill`, body carrier + tracking number): only after receiving the old goods (409 otherwise), once; `changeStock` with kind `sale` (−quantity, releasing the hold) pointing to the order and the request; the request is `resolved`; a shop message and the "resolved" email with the tracking number; audit `support.exchange_ship`.
- Exchanges have no refund proposal (`returnRefund` is for returns only).
- Job `overdue-exchanges` at 7:00 daily (Vietnam time): sets `exchange_overdue_at` on accepted exchange requests ≥ 14 days old, goods not received, not closed. Set once, no automatic cancellation, no release of goods. The admin list filters with `exchangeOverdue=true` (flagged and goods not received).
- Customers see exchangeable variants: `GET …/support-requests/exchange-options` (order lookup link; accounts add `?orderCode=`). Per line: the held SKU, the returnable/exchangeable quantity, the variants of the same product, same price, on sale, in stock.
- Web:
  - customers: the type "Đổi size hoặc màu" (exchange size or colour) in the form (when the order has been delivered), choosing line, quantity, variant; the request page shows "đổi sang" (exchanged to) and the exchange tracking number;
  - admin: `AdminSupportReturnPanel` shared with exchanges ("Đổi sang" column, held quantity, overdue flag, handover form); the filter "Đổi hàng quá hạn gửi" (exchange shipment overdue); audit labels.
  - Staff can create exchange requests on behalf through the API (`AdminCreateSupportRequest`); the create-on-behalf page has no exchange form yet.
- Test `api/test/support-exchanges.test.ts` (8). Ticket 04's "only returnable" test was updated for the new error message.
- Results: 8 new tests pass; the whole API suite 689/689. The UI has not been tried in a browser; E2E is in ticket 07.

**Fixed after review (2026-11-18):**
- **Exchanges cover the whole line.** The quantity exchanged must equal everything the customer still keeps of the line (`keptQuantities`: the line's quantity minus what return requests have received), and the line must have no other return or exchange request occupying it, otherwise 409. As a result everything the customer keeps of a line is always one variant, and "the variant the customer holds" per line is correct. Trade-off: a customer who bought 2 of the same variant cannot exchange just 1. `exchange-options` returns `returnable` = the quantity exchangeable for the whole line, 0 if the line is occupied; the form shows a fixed quantity.
- **An exchange request whose old goods have been received cannot finish before the new goods are shipped** (409): it must be handed over first. The hold is released only when closing before the old goods are received.
- **The stock ledger shows the request number** (`StockMovement.supportRequestCode`, linked on the stock history page). Tests check the ledger through `GET /api/admin/stock/movements`, not by reading prisma.
