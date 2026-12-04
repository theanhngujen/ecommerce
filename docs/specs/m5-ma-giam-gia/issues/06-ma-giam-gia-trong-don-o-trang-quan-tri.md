# 06: Vouchers on orders in the admin

**What to build:**
- Staff see the code and discount on order detail, can filter the order list by code, and see from a voucher's detail page which orders used it.

**Blocked by:** 02, 03

**Status:** resolved

- [x] Admin API order detail also returns the code, its kind and value at order time, the discount, the subtotal after discount and per-line discounts
- [x] Admin API order list gains a voucher filter (by code string, case-insensitive)
- [x] Admin API voucher detail gains the list of orders that used it (order number, customer, status, discount, time), paged with `PageQuery`, including cancelled orders marked as not counting as a use
- [x] Admin web: order detail's money block has a voucher line; the order list has a code filter; voucher detail has a table of orders that used it, each row linking to order detail. The packing slip does not change
- [x] HTTP tests: order detail has every field; the code filter returns the right orders; a voucher's order list is right and cancelled orders are marked; permissions follow `order.view` like the existing order APIs

Spec: "Admin API", "Web" (admin) sections.

**Implementation decisions (2026-11-16):**
- `OrderLineView` (used by both customers and admin) gains the line's `discount`; customers can see per-line discounts through the lookup link.
- `AdminOrder` gains `voucher` (`{ id, code, kind, amount, percent, maxDiscount }` captured at order time, or `null`) and `subtotalAfterDiscount`. The order's code and discount are already in `PublicOrder` since ticket 03. `kind` is redeclared as a local enum, because `orders.ts` does not import `vouchers.ts` (`vouchers.ts` imports `orders.ts`).
- `AdminOrderQuery.voucherCode`: filters on `order.voucher_code` with the uppercased string, without joining the `voucher` table. No index yet; few orders have codes.
- `GET /api/admin/vouchers/:id/orders` (`PageQuery`, newest first): every order with `voucher_id`, including cancelled ones, with `counted = status !== 'cancelled'`. Permissions follow the voucher router (`order.view` or `voucher.manage`). A nonexistent voucher gives 404. Schemas `VoucherOrder`, `VoucherOrderPage`.
- Web:
  - admin order detail: a "giảm …" (discount) line under the line total of each discounted line, a "Mã giảm giá CODE (amount)" line (linking to the voucher page when that page is accessible) and "Tiền hàng sau giảm" (subtotal after discount);
  - order list: a "Mã giảm giá" filter field, also accepting `?voucherCode=` in the URL (opening with the "all" filter);
  - voucher detail: a "Đơn đã dùng mã" (orders that used the code) table (20 orders per page, cancelled orders marked "Không tính lượt" (not counted), linking to order detail) and a "Lọc ở danh sách đơn" (filter in order list) link. Links to other pages are filtered by permission from `ADMIN_MENU_ITEMS`.
  The packing slip does not change.
- Test `api/test/admin-orders-voucher.test.ts` (5 tests). Whole API suite: 56 files, 588 tests pass.
- The admin pages have not been tried in a browser; E2E is in ticket 07.
