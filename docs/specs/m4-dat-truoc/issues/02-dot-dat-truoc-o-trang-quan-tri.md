# 02: Pre-order campaigns in the admin

**What to build:**
- Sales staff create, edit and close pre-order campaigns for a product, including: variants and allocations per variant, deposit rate, expected delivery time, closing deadline, days to pay the remaining balance, supply status with an internal note.

**Blocked by:** none

**Status:** resolved

- [x] The campaign table and campaign variant table as in the spec. Constraints: deposit rate 10–100, allocation ≥ 1, days ≥ 1 (default 7), delivery "from" ≤ "to", each variant once per campaign, variants must belong to the campaign's product
- [x] A campaign is open when `closed_at` is empty and the closing deadline has not passed. At most one open campaign per product: lock the product `FOR UPDATE` on creation, a duplicate gives 409. Campaigns cannot be created for unpublished or archived products
- [x] Editing: expected delivery time, closing deadline, allocations, adding variants, supply status (`not_ordered`, `ordered`, `in_transit`, `issue`) and note. Closing by hand writes `closed_at`, cannot be reopened
- [x] Write the "allocations used" function (total quantity of the campaign's non-cancelled pre-orders per variant) and apply the locking rules: lowering allocations below allocations used gives 409; once the campaign has orders, the deposit rate and days cannot change, and variants with orders cannot be removed (409). Before ticket 04 there are no orders, so tests build orders with `prisma`
- [x] A new permission `preorder.manage` (owner, sales) for writes; `order.view` to view. Every write goes through `audited()`
- [x] API: list (filter open/closed, by product, `PageQuery`), detail (per variant: allocations, allocations used), create, edit, close. Schemas in `@ecommerce/shared`
- [x] Admin web: a "Đặt trước" (pre-orders) entry in `ADMIN_MENU_ITEMS` (campaign list, create/edit form, close button)
- [x] HTTP tests: create/edit/close; a second open campaign for the same product 409; after the closing deadline a new campaign can open; the locking rules above; 403 without permission; full audit

Spec: "Pre-order campaigns", "Permissions" sections.

**Implementation decisions (2026-11-15):**
- Migration `20261114000200_preorder_campaigns`:
  - enum `preorder_supply_status`;
  - table `preorder_campaign` with checks: deposit 10–100, `delivery_from <= delivery_to`, `remainder_days >= 1`;
  - table `preorder_campaign_variant` (primary key `(campaign_id, variant_id)`, check `allocation >= 1`);
  - `order.preorder_campaign_id` (nullable, FK, index). This column is added in ticket 02 instead of 04, since the "allocations used" function needs to know which campaign an order belongs to. Ticket 04 still adds the order kind and deposit fields.
  The migration was compared against the schema with `prisma migrate diff` on a temporary Postgres: no M4-related difference.
- "Variants belong to the campaign's product" and "at most one open campaign per product" are not written as constraints: the second depends on the current time. The API checks both; campaign creation locks the product row `FOR UPDATE`. A test with three concurrent requests: exactly one 201.
- `api/src/preorders/campaigns.ts`:
  - `isCampaignOpen`, `openCampaignWhere`;
  - `usedAllocations(db, campaignIds)`: one SQL query summing `order_line.quantity` of orders with a `preorder_campaign_id` and `status <> 'cancelled'`, grouped by campaign and variant;
  - `loadCampaign`, plus the response mapping functions.
  Tickets 03 and 04 reuse these functions.
- Route `/api/admin/preorder-campaigns` (`admin-preorder-campaigns.ts`). The router needs `order.view` **or** `preorder.manage`; writes need `preorder.manage`:
  - `GET /` (`state=open|closed|all`, `productId`, `PageQuery`, newest first; with `variantCount`, `totalAllocation`, `totalUsed`);
  - `GET /:id`;
  - `POST /` (201);
  - `PATCH /:id`;
  - `POST /:id/close`.
  No delete endpoint.
- Error codes:
  - an unpublished or archived product, or one that already has an open campaign → 409;
  - an unknown variant, one from another product, or a discontinued one (only checked for variants **newly** added to the campaign) → 400 at `variants.<i>.variantId`;
  - a closing deadline in the past → 400 `closesAt`;
  - allocation < allocations used → 409 at `variants.<i>.allocation`;
  - removing a variant with orders → 409 `variants`, the message naming the SKU;
  - changing the deposit rate or days when the campaign has non-cancelled orders → 409.
- `PATCH` takes optional fields. `variants` is the **whole** list after saving: add, change allocations, remove variants without orders. Changing the closing deadline of a closed campaign (by hand or by deadline) → 409, since that would reopen it. A closed campaign can still have its supply progress, delivery dates and allocations edited. It locks the campaign then the allocation rows `FOR UPDATE` in variant order; ticket 04 needs to lock the allocation rows when checking for allocations left.
- No change (resending the current values) → 200, no audit. Closing a closed campaign → 200, no audit.
- Audit:
  - `preorder.campaign.create`: `after` is the input;
  - `preorder.campaign.update`: `before`/`after` with only the changed fields, `variants` as a sorted list;
  - `preorder.campaign.close`: `after { closedAt }`.
  `entityType` `preorder_campaign`.
- The `preorder.manage` permission is granted to sales (owner has every permission). Sales already have `order.view`. Warehouse and accountant can only view.
- Web:
  - `/admin/preorders` (list, filter All/Open/Closed);
  - `/admin/preorders/new` (picks a published product through `/api/admin/products`, so it needs product view permission; owner and sales both have it);
  - `/admin/preorders/[id]` (detail, "Sửa đợt" (edit campaign), "Đóng đợt" (close campaign) with confirmation).
  The shared form is `AdminPreorderCampaignForm`. The form locks the deposit rate and days when the campaign has orders, locks the closing deadline when the campaign is closed, and does not allow unchecking variants with orders. The closing deadline field is `datetime-local`, only accurate to the minute, so the form sends `closesAt` only when the user changes it. The detail page only loads products (to add variants) when the user has the Products page permission, taken from `ADMIN_MENU_ITEMS`.
- Menu: "Đặt trước" in the Sales group, permission `order.view` or `preorder.manage`. Supply status labels live in `utils/preorderLabels.ts`.
- **Not yet viewed in a browser.** The Nuxt typecheck passes; E2E is in ticket 11.
- Tests: `api/test/preorder-campaigns.test.ts` (13 tests). The whole API suite (42 files, 468 tests) passes locally.
