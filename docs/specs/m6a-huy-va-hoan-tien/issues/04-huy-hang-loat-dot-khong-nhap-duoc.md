# 04: Bulk cancellation when a pre-order campaign cannot get its goods

**What to build:**
- When the supplier says the goods will not come, sales staff click once on the campaign detail to:
  - close the campaign;
  - cancel every deposit-paid order whose goods have not arrived, each with a full refund;
  - email each customer.

**Blocked by:** 03

**Status:** resolved

- [x] `POST /api/admin/preorder-campaigns/:id/cancel-unsupplied`, needing both `order.cancel_paid` and `preorder.manage`, body `{ note }` required. In one transaction:
  - close the campaign if it is open;
  - cancel the orders that are `processing` + `deposit_paid` with an empty `arrived_at`, with `supply_failed` and a full refund, through the same cancel function as tickets 02/03;
  - partly held goods become in-stock goods, not redistributed to any order in the campaign;
  - return the list of cancelled order numbers.

  Audit: one `preorder_campaign.cancel_unsupplied` entry for the action, plus one entry per order.
- [x] A preview endpoint (or returned with campaign detail): the number of orders to be cancelled and the total to be refunded, for the confirmation dialog.
- [x] Admin web: a "Hủy các đơn chờ hàng (không nhập được)" (cancel waiting orders, supply failed) button on campaign detail, a confirmation dialog stating the number of orders and the total, a required note field.
- [x] HTTP tests:
  - only deposit-paid orders not yet arrived are cancelled; arrived orders, fully paid orders and orders awaiting deposit are unchanged (orders awaiting deposit still expire by themselves as in M4);
  - each order has a full refund and an email;
  - the campaign is closed;
  - partly held goods become in-stock goods;
  - missing either permission gives 403;
  - a second call cancels nothing more.

Spec: "Bulk cancellation when a campaign cannot get its goods" section.

**Implementation decisions (2026-11-17):**
- `api/src/preorders/unsupplied.ts`:
  - `previewUnsupplied` lists the waiting orders (`DEPOSITED_PREORDER` of the campaign, `arrived_at` empty), in deposit order, with each order's refundable amount. Writes nothing;
  - `cancelUnsupplied` runs in one transaction:
    1. lock the campaign `FOR UPDATE`;
    2. close the campaign if still open. It closes first, so no customer can pre-order into the campaign while its orders are being cancelled;
    3. for each order: lock the order, read the refundable amount, then call `cancelPaidOrder` with `supply_failed`, a full refund and the action's note.
- `cancelPaidOrder` gains the option `{ reallocate: false }`:
  - with this option, goods held for a partly arrived order become in-stock goods, instead of passing to orders of the same campaign that are about to be cancelled;
  - cancelling a single order still redistributes as in ticket 03.
- Audit: each order has one `order.cancel_paid` entry (from `cancelPaidOrder`); the action adds one `preorder.campaign.cancel_unsupplied` entry (whether the campaign was closed, the note, the cancelled order numbers).
- Endpoints:
  - `GET /api/admin/preorder-campaigns/:id/cancel-unsupplied`: preview. Needs the campaign view permission like the other campaign routes (`order.view` or `preorder.manage`);
  - `POST /api/admin/preorder-campaigns/:id/cancel-unsupplied`: body `{ note }` required; returns `{ cancelledOrderCodes, campaign }`. `requirePermission` takes several permissions as "any one is enough", so the route chains two middlewares to require both `order.cancel_paid` and `preorder.manage`.
- Deposit-paid orders not yet arrived have no remaining balance link (the link is only created once the goods have arrived), so the bulk action need not cancel links.
- Web:
  - the campaign detail page has the "Hủy các đơn chờ hàng (không nhập được)" button, shown only with both permissions;
  - clicking it loads the preview: the list of orders, each refund amount, the total; with a required note field and a `confirm` dialog before sending.
- Audit labels for `order.cancel_paid` (missing since ticket 02) and `preorder.campaign.cancel_unsupplied`.
- The audit action is named `preorder.campaign.cancel_unsupplied`, following the existing convention `preorder.campaign.close`, not `preorder_campaign.…` as the ticket says.
- Fully paid orders have no separate test. An order can only pay the remaining balance after its goods have fully arrived, so it always has `arrived_at` and is excluded together with arrived orders (tested).
- Test `api/test/preorder-unsupplied.test.ts` (3 tests). The case "only one of the two permissions" cannot be tested, since no existing role has `order.cancel_paid` without `preorder.manage` or the reverse (sales have both). The test only checks that warehouse and accountant get 403.
- The UI has not been tried in a browser; E2E is in ticket 07.
