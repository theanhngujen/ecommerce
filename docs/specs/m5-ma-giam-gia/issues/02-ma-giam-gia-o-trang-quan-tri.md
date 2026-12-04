# 02: Vouchers in the admin

**What to build:**
- Sales staff create, edit and disable vouchers, and see the voucher list with redemptions so far. No order uses a voucher yet (ticket 03), but the reference column on orders and the redemption-counting function are built here to apply the locking rules.

**Blocked by:** none

**Status:** resolved

- [x] The voucher table as in the spec's "Vouchers" section, with two scope join tables (brands, categories). Checks: `percent` has a value of 1–50 and a maximum discount; `fixed` has a value ≥ 1,000 and no maximum; minimum order ≥ 0; end after start; total uses ≥ 1 if set; uses per customer ≥ 1. The code is stored uppercase, letters and digits only, 4–20 long, unique
- [x] Add the column `order.voucher_id` (nullable, FK, index) in this ticket already, so the redemption-counting function can be written. The columns capturing the code and discount come in ticket 03
- [x] The function `usedRedemptions(db, voucherIds)` counts non-`cancelled` orders per voucher, and `customerRedemptions(db, voucherId, email, phone)` counts by email (lowercase) **or** phone number. Tests build orders with `prisma`
- [x] Status computed on read: upcoming, running, expired, disabled. Disabling writes `disabled_at` and cannot be undone
- [x] Editing: with no redemptions, every field except the code string is editable; with redemptions, only the description, end time, total uses (not below the number used) and disabling. Violations return 409. A duplicate code (different case) returns 409
- [x] A new permission `voucher.manage` (owner, sales) for writes; viewing works with `voucher.manage` **or** `order.view`. Every write goes through `audited()`: `voucher.create`, `voucher.update` (before and after, only changed fields), `voucher.disable`
- [x] API `/api/admin/vouchers`: list (filter by status, search by code, `PageQuery`, with redemptions so far), detail (with scope), create, edit, disable. No delete endpoint. Schemas in `@ecommerce/shared`
- [x] Admin web: a "Mã giảm giá" (vouchers) entry in `ADMIN_MENU_ITEMS`, a list, a create/edit form (locking uneditable fields once redeemed, reusing the existing brand and category pickers), a detail page, a disable button with confirmation
- [x] HTTP tests: create/edit/disable; duplicate code 409; rate > 50, missing maximum, malformed code give 400; editing a locked field after redemptions 409; lowering total uses below the number used 409; missing `voucher.manage` 403; `order.view` can view but not write; full audit

Spec: "Vouchers", "Permissions", "Admin API" sections.

**Implementation decisions (2026-11-16):**
- Migration `20261117000100_vouchers`:
  - enum `voucher_kind`;
  - table `voucher`: `amount`/`max_discount`/`min_subtotal` are `BIGINT` VND like the order money columns; sale types are an array column `sale_types order_kind[]` (reusing the order kind enum) instead of two flags;
  - checks: `voucher_code_check` (`^[A-Z0-9]{4,20}$`), `voucher_kind_check` (`fixed` has only `amount >= 1000`; `percent` has only `percent` 1–50 and `max_discount >= 1000`), `voucher_min_subtotal_check`, `voucher_period_check` (`ends_at > starts_at`), `voucher_sale_types_check` (not empty), `voucher_limits_check`;
  - join tables `voucher_brand`, `voucher_category` (composite primary keys);
  - `order.voucher_id` (nullable, FK, index). The columns capturing the code and discount are left to ticket 03.
- `api/src/vouchers/vouchers.ts`: `voucherStatus`, `voucherStatusWhere` (one definition of status), `usedRedemptions(db, ids)` (`groupBy` over non-`cancelled` orders), `customerRedemptions(db, voucherId, { email, phone })` (email compared lowercase since orders store email lowercase; with neither given it returns 0), `toVoucher`, `loadVoucher`.
- Route `/api/admin/vouchers` (`admin-vouchers.ts`). The router needs `order.view` **or** `voucher.manage`; writes need `voucher.manage`: `GET /` (`status=all|upcoming|active|expired|disabled`, `q` partial code search, `PageQuery`, newest first), `GET /:id`, `POST /` (201), `PATCH /:id`, `POST /:id/disable`. No delete endpoint.
- Shared schemas `shared/src/vouchers.ts`: `VoucherCreate` (code uppercased), `VoucherUpdate` (partial, no `code`), `VoucherDraft` (the full shape, to check cross-field constraints after merging), `VOUCHER_FIELDS_EDITABLE_AFTER_USE`, `Voucher`, `VoucherPage`, `VOUCHER_MAX_PERCENT = 50`.
- Editing: locks the `voucher` row `FOR UPDATE` (ticket 03 locks the same row when creating orders). Fields are compared in normalised form (ISO timestamps, sorted lists); nothing changed → 200, no audit. A disabled voucher → 409. With redemptions, changing a field other than description, end time, total uses → 409 with per-field `fields`. Total uses < number used → 409 `totalLimit`. Then the edit is merged into the current record and `parse(VoucherDraft)` runs (for example switching to `fixed` without `amount` → 400). A changed scope deletes and recreates the join rows.
- Error codes: duplicate code (unique) → 409 `code`; nonexistent brand/category → 400 `brandIds.<i>`/`categoryIds.<i>`.
- Audit: `voucher.create` (`after` is the normalised input), `voucher.update` (`before`/`after` with only the changed fields, scope as sorted `brandIds`/`categoryIds`), `voucher.disable` (`after { disabledAt }`). `entityType` `voucher`. Disabling an already disabled voucher → 200, no audit.
- The `voucher.manage` permission is granted to sales (owner has every permission). Warehouse and accountant can view through `order.view`.
- Web:
  - `/admin/vouchers` (status filter, code search, used / total uses column);
  - `/admin/vouchers/new`;
  - `/admin/vouchers/[id]` (detail, "Sửa mã" (edit), "Tắt mã" (disable) with confirmation).
  The shared form `AdminVoucherForm`: scope is picked from checkbox lists of brands and categories (reading `/api/admin/brands`, `/api/admin/categories`, loaded in `onMounted` because the form sits inside a `v-if`). Once a voucher has redemptions, every input except description, end time and total uses is locked, and only those three fields are sent. Time inputs only go to the minute, so `startsAt`/`endsAt` are sent only when the user changes them. The "Mã giảm giá" menu entry sits in the Sales group.
- The list of orders that used a voucher on its detail page is left to ticket 06.
- Test `api/test/vouchers-admin.test.ts` (14 tests). Vouchers are attached to orders with `prisma` since there is no checkout-with-voucher path yet; `customerRedemptions` is called directly since there is no HTTP path yet. The admin UI has not been tried in a browser; E2E is in ticket 07.
