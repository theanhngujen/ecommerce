# 07: Brands and the category tree

**What to build:**
- Staff with `catalog.edit` manage brands: name, slug, description, visibility. Brand logos are added in ticket 10.
- Staff manage a parent–child category tree. Each category belongs to a product group (footwear, clothing, watches, bags, fragrance).
- Customers browse brand pages and category pages on the website. Without products, the page shows an empty state.

**Blocked by:** 03 (Permissions, staff management and the audit log)

**Status:** resolved

- [x] The 5 fixed product groups exist, as roots of the category tree. Each category belongs to a product group; a subcategory must share its parent's product group (ADR 0004). No "Men/Women" style category spanning several product groups
- [x] Hiding a brand or category only removes it from menus, public lists and its own page; it does not hide the products inside (products depend only on their own status)
- [x] Brand and category slugs are unique. No cycles can be created in the category tree
- [x] A category that still has subcategories (in later tickets: still has products) cannot be deleted; it can only be hidden
- [x] Every create, edit and hide action writes an audit record; without `catalog.edit`, 403
- [x] The public API returns the list of visible brands and the category tree
- [x] The admin has a brand CRUD screen and a category tree screen. The website has a category menu, brand pages and category pages (SSR, mobile first)
- [x] HTTP tests for:
  - duplicate slugs are rejected;
  - a subcategory from a different product group is rejected;
  - creating a cycle in the tree is rejected;
  - a hidden brand does not appear in the public API;
  - permission checks

**Implementation decisions (2026-10-23):**
- Product groups are a fixed enum `product_type` (footwear, apparel, watch, bag, fragrance), not DB rows; a category with a null `parent_id` is a direct child of its product group. Ticket 08 attaches attribute schemas to this enum.
- A category's product group is fixed at creation; changing the parent only works within the same product group. A different product group or a cycle is 409 on field `parentId`; a non-existent parent is 400.
- Hiding a category also removes its whole subtree from the public tree and their own pages (404), since customers no longer have a path to that branch. Products are still not hidden along with it. **Needs owner confirmation** before tickets 09/12.
- Slugs are unique per table: a brand and a category may share a slug since the URLs have separate prefixes `/thuong-hieu/` and `/danh-muc/`. Slugs are editable.
- Brands have no delete action, only hide ("CRUD" read as create, read, update, hide), since products in ticket 09 will reference them. Categories can be deleted when they have no children, audited as `catalog.category.delete`.
- Actions changing the tree's shape (create, change parent, delete) are serialised with `pg_advisory_xact_lock` so two simultaneous parent changes cannot create a cycle.
- The existing `catalog.edit` permission (owner, sales, warehouse) is used for both brands and categories.
- Left after code review: merge the `slugTaken`/`updateX` helpers repeated between the two routers and the `run()` repeated across admin pages; the slug regex is repeated in the admin forms' `pattern` attribute.
