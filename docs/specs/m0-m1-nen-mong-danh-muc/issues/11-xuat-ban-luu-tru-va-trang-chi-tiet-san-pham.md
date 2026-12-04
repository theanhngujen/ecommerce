# 11: Publishing, archiving and the product detail page

**What to build:**
- Staff publish a product once it qualifies, or archive a product no longer sold without losing history.
- Staff attach the applicable policies (returns, warranty) to a product.
- Customers open the product detail page on a phone and see:
  - large images;
  - a variant picker allowing only combinations that exist; choosing changes the price, SKU and image; each variant has its own shareable URL by SKU;
  - the struck-through brand price labelled "Giá hãng" (brand price, if any) and the sale price;
  - the product group's characteristic specs, with labels from the schema;
  - the size chart, usage/care instructions;
  - published origin information;
  - links to the applicable policies.
- Category pages and brand pages show product cards with a "từ X ₫" (from X ₫) price.

**Blocked by:** 04 (Versioned content pages and the legal footer), 10 (Product images and brand logos)

**Prototype:** branch `prototype/vong-doi-san-pham`, file `api/src/catalog/PROTOTYPE-vong-doi-san-pham.html`. The `Catalog` module in the file (functions `apply`, `customerView`, `invariants`) was tried out with the lifecycle rules of tickets 09 and 11; it can serve as a starting point.

**Status:** resolved

- [x] Only products with at least 1 on-sale variant and at least 1 image can be published. Otherwise rejected with the reason
- [x] Archiving makes the product disappear from the public API but it stays in the admin with its full audit. It can be moved back to draft
- [x] Valid transitions: Draft → Published; Draft → Archived; Published → Archived; Archived → Draft. No direct unpublish back to Draft: archiving is the only way to take a product off the website
- [x] The last image of a `published` product cannot be removed (like the last on-sale variant rule in ticket 09); the error suggests archiving the product
- [x] Policies can be attached to a product (referencing ticket 04's policy content pages)
- [x] The public API gets product detail by slug, returning: product information, the schema for displaying labels, the on-sale variants with their attribute combinations, prices and images, and the policies. Draft or archived products return 404
- [x] List APIs by category (including subcategories) and by brand return product cards: the lowest price among on-sale variants, the matching brand price, a main image
- [x] The product detail page is SSR rendered. The variant is chosen through an SKU parameter in the URL; opening a URL with an SKU preselects that variant
- [x] Publishing and archiving both write audit records
- [x] HTTP tests for:
  - publishing without variants or without images is rejected;
  - removing the last image of a `published` product is rejected;
  - moving a `published` product straight to draft is rejected; archiving from draft is accepted;
  - draft or archived products do not appear in the public API;
  - the "from X" price really is the lowest on-sale variant price;
  - discontinued variants are not returned

**Implementation decisions (2026-10-23):**
- Published snapshot (CODING_STANDARDS): each publish creates a `product_version` row (migration `20261025001100_product_publishing`, append-only through a trigger like `content_page_version`) holding a `snapshot` JSONB `ProductSnapshot` (`api/src/catalog/publication.ts`): every field customers see, only on-sale variants with prices, images (storage key, alt, attached variants), policy page ids. Columns copied out for filtering/sorting: `slug, product_type, brand_id, category_id, from_price, from_compare_at_price, published_at`. `product.live_version_id` points at the version customers see; check constraint `status = published` ⇔ has a `live_version_id`. The public API reads only from this version; brand and category names, the attribute schema and policy page titles are read from their own records (not fields of the product draft). Ticket 12 should filter/search on the `product_version` of `live_version_id`.
- Consequence: edits to the product, variants, **prices**, images and policies of a published product only show to customers after "Xuất bản thay đổi" (publish changes; `PUT …/status` with `published` while already published). The admin has `hasUnpublishedChanges`. **Needs owner confirmation**: an accountant (`price.edit`) changing a price needs someone with `catalog.edit` to republish before it takes effect; `price.edit` has not been given publish rights.
- So there is no need to block clearing the price of an on-sale variant of a `published` product (ticket 09's open item): the price customers see is in the snapshot; republishing is rejected until there is a price. Publish conditions: at least one on-sale variant, every on-sale variant has a price, at least one image; errors are 409 with `fields` (`variants`, `variants.N.price`, `images`).
- Admin API (permission `catalog.edit`, an existing one): `PUT /api/admin/products/:id/status` (`ChangeProductStatusRequest`), `PUT /api/admin/products/:id/policies` (`ProductPoliciesRequest { pageIds }`, only `policy` pages, otherwise 400 on `pageIds.N`), `GET /api/admin/products/policy-pages` (`PolicyPageOptionList`, product view permission, so product editors don't need `content.edit`). `GET /api/admin/products/:id` now returns `AdminProductDetail` (adding `policyPageIds, liveVersion, hasUnpublishedChanges`). Routes in `api/src/routes/admin-product-publishing.ts`.
- Transitions: published → draft and archived → published are 409 on `status`; keeping the same status or republishing with no change gives 200, writes no audit, creates no version. Audits `catalog.product.publish|archive|unarchive` (`entityType: 'product'`, `{ status, liveVersion }`), `catalog.product.policies` (`{ policyPageIds }`). Archiving keeps the product, old versions and audit.
- Slugs are only unique among drafts, so publishing also checks that no other product on the website uses that slug (locked with `pg_advisory_xact_lock`), a clash is 409 on `slug`. Changing the slug and republishing makes the old URL 404 (redirects left for ticket 14).
- Images: the last image of a `published` product cannot be removed (409 on `imageId`, suggesting archiving). Removing an image still in the version customers see keeps its files on storage; the files are deleted on republish or archive. Images attached only to discontinued variants do not enter the snapshot.
- Deleting a category still referenced by a published version (including old versions) is 409.
- Public API: `GET /api/products?category=&brand=&page=` (`ProductCardList`, 24 per page, most recently published first; a category includes all subcategories even hidden ones; an unknown slug gives an empty list) and `GET /api/products/:slug` (`PublicProduct`: `attributeSchema` for displaying labels, on-sale `variants`, `images` with `skus`, `policies` only published pages, `brand.slug`/`category` are `null` when hidden). Cards: the lowest `fromPrice`, that same variant's `compareAtPrice`, the first image. `GET /api/brands/:slug` now returns `logo`.
- Web: `/san-pham/[slug]` SSR, `?sku=` selects the variant; each option is a link to the SKU of the existing variant closest to the current selection (works even without JavaScript). `ProductCardGrid` on `/danh-muc/[slug]` and `/thuong-hieu/[slug]` (paging with `?trang=`, the brand page shows the logo). Admin: "Xuất bản" (publish) and "Chính sách áp dụng" (applicable policies) sections in `/admin/products/:id`. `scripts/smoke.ts` builds a published product and checks the pages above.
- Merged with ticket 13: `PublicProduct.commitments` (`publicCommitments`), shown with `EvidencedCommitments` right after the published origin information; the temporary route `GET /api/products/:slug/commitments` was dropped. Commitments are read live, not through the snapshot (keeping the decision awaiting owner confirmation in ticket 13). Smoke also builds a warranty commitment.
- Still open: meta tags/canonical/schema.org left for ticket 14; search and filters left for ticket 12.
- After code review (2026-10-24): evidence-backed commitments now live in `ProductSnapshot.commitments`, copied at publish; the customer page reads them from the snapshot. Old versions without this field read as empty. Price changes on published variants reach the website immediately (see ticket 09). Attribute labels on the customer page still read from the current schema, not the snapshot: known, kept as is.
