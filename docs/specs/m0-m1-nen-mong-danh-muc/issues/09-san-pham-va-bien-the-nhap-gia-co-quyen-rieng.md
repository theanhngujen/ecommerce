# 09: Draft products and variants, prices under their own permission

**What to build:**
- Staff with `catalog.edit` create and edit products in draft status, with:
  - brand, category, name, slug, model code;
  - description, usage/care instructions, size chart;
  - published origin information (no warranty field; a warranty is an evidence-backed commitment in ticket 13);
  - product-level attributes, validated against the schema;
  - the "ground shipping only" flag.
- Staff create the product's variants. Each variant has a unique SKU and a variant-level attribute combination (e.g. colour × size) that must not repeat within the product. Variants are on sale or discontinued.
- Only people with `price.edit` can set and change the sale price and brand price (`compare_at_price`, the brand's official retail price). Each price change writes a separate audit record with the old and new price.

**Blocked by:** 08 (Attribute schemas per product group)

**Status:** resolved

- [x] New products are always `draft`. Product-level attributes are stored as JSONB, validated against the product group's schema (taken from the category), with per-field errors
- [x] The size chart is structured table content. Products have a published origin information field and no warranty field at all (ADR 0005)
- [x] The last on-sale variant of a `published` product cannot be discontinued; the error suggests archiving the product instead
- [x] A variant's SKU is unique across the system; a variant's attribute combination is unique within the product. Duplicates are rejected with a clear error
- [x] `price` and `compare_at_price` are integer VND, VAT included. `price > 0`; `compare_at_price` empty or `>= price`
- [x] Someone with only `catalog.edit` sending a price change gets 403. Someone with `price.edit` changing a price writes the audit `price.change` with the variant, old price and new price
- [x] Every product and variant create and edit writes an audit record
- [x] Completing ticket 08: a schema change that breaks existing products is rejected, with the list of affected products. A category that still has products cannot be deleted
- [x] The admin has a product list and a product editor; the attribute form is generated from the schema; there is a variant table. Price fields are editable only with `price.edit`
- [x] HTTP tests for:
  - attribute errors against the schema;
  - duplicate SKU, duplicate combination;
  - `compare_at_price < price`;
  - `catalog.edit` without `price.edit` gets 403 when changing a price;
  - the `price.change` audit has the old and new price;
  - a schema change with violating products is rejected;
  - discontinuing the last on-sale variant of a `published` product is rejected (building the `published` product directly in the DB since publishing belongs to ticket 11)

**Implementation decisions (2026-10-23):**
- Storage: migration `20261025000900_products_variants`, tables `product` (enum `product_status`) and `product_variant` (enum `variant_status`: `active | discontinued`). The size chart is JSONB `SizeChart` `{ columns: string[], rows: string[][] }` (each row with exactly the number of columns, or `null`). Published origin information is `originStatement`; there is no warranty field. Model code `modelCode`, usage/care instructions `usageCare`, flag `groundShippingOnly`. Policy links are left for ticket 11.
- A product's product group (`productType`) comes from the category at creation and is fixed; changing category only works within the same product group (a different group is 409 on `categoryId`), since changing product group would break every variant's attributes. Products do not depend on the hidden status of brands/categories: hidden brands and categories can be attached.
- Prices stored as `BIGINT` (watches can exceed 2.1 billion VND), the API returns numbers. `price` may be empty (draft variants created by someone without `price.edit`); DB check constraints: `price > 0`, `compare_at_price` empty or `>= price` (a brand price without a sale price is also rejected). **Ticket 11 must check that on-sale variants have prices when publishing.**
- SKUs are stored uppercase (`am90-den-40` becomes `AM90-DEN-40`), so duplicate SKUs are case-insensitive. Unique variant attribute combinations through a unique index `(product_id, attributes)` on JSONB (Prisma cannot declare it, it only exists in the migration) plus a check under a `FOR UPDATE` lock on the product row; discontinued variants count too. Products without variant-level attributes (watches per the seeded schema) can therefore have only one variant.
- Admin API: `GET /api/admin/products` (`AdminProductList`), `GET /api/admin/products/:id` (`AdminProduct` with `variants` by `sortOrder`), `POST /api/admin/products`, `PUT /api/admin/products/:id` (body `ProductRequest`, replacing the whole content; does not change status), `POST /api/admin/products/:id/variants`, `PUT /api/admin/products/:id/variants/:variantId` (body `VariantRequest`; `sortOrder` omitted on create puts it last). Shared schemas in `shared/src/products.ts`. Errors: duplicate slug/SKU 409 on `slug`/`sku`, duplicate combination 409 on `attributes`, discontinuing the last on-sale variant of a `published` product 409 on `status` (the message suggests archiving the product).
- Permissions: existing ones. Viewing products needs `catalog.edit` **or** `price.edit` (the accountant must see variants to set prices); `requirePermission` now takes several permissions meaning "at least one", and the web's `can()` likewise. Creating/editing products and creating variants need `catalog.edit`. On variant `PUT`, the permission follows the change: changing SKU, attributes, status, order needs `catalog.edit`; `price`/`compareAtPrice` differing from the current price needs `price.edit` (403 when missing, including creating a variant with a price). Omitting the price fields or resending exactly the current price does not need `price.edit`. No separate price route: the accountant sends the whole variant with the other fields unchanged.
- Audit: `catalog.product.create|update` (`entityType: 'product'`, `before`/`after` being all business fields), `catalog.variant.create|update` (`entityType: 'product_variant'`, with `productId, sku, attributes, status, sortOrder`, without prices), `price.change` (`entityType: 'product_variant'`, `entityId` the variant, `before`/`after` being `{ productId, sku, price, compareAtPrice }`; creating a variant with a price has `null` as the old price). Saving with no changes writes nothing.
- Completing ticket 08: `findViolatingProducts` in `api/src/catalog/attribute-schemas.ts` checks the attributes of every product (any status) and variant of the product group against the new schema. Writing products/variants holds `lockAttributeSchema(tx, type, 'share')`. Deleting a category that still has products is 409; deletion locks the category row `FOR UPDATE`, attaching a product to a category locks it `FOR KEY SHARE`, so these two cannot both slip past the check.
- Web: `/admin/products` (list, a create form with product-level attributes generated from the selected category's schema) and `/admin/products/:id` (general information, attributes generated from the schema through the `AttributeInput` component, a cell-editable size chart, the variant table). Price fields are only editable and only sent with `price.edit`; someone with only `price.edit` sees the rest read-only. The schema comes from the public API `/api/attribute-schemas/:productType` since the admin API needs `catalog.edit`. No customer page changed so `scripts/smoke.ts` is unchanged.
- Small fix: the comment `/// Nút trong cây danh mục…` (node in the category tree…) in `schema.prisma` was attached to `AttributeSchema` by mistake in ticket 08, moved back to `Category`.
- Still open: no optimistic locking when two people edit the same product (whoever saves last overwrites). No delete action for variants or products yet (products are only archived, ticket 11). Clearing the price (`price: null`) of an on-sale variant of a `published` product is not blocked yet; decide together with ticket 11.
- After code review (2026-10-24): changing the price of a variant of a `published` product that is on the website puts the new price on the website immediately: the same transaction creates a new `product_version` copying the published version and replacing only that variant's price (`publishedBy` is the price editor), writing `price.change` with `catalog.product.publish`; draft content is not exposed. The price of an on-sale or on-website variant of a `published` product cannot be cleared (`price: null`) (409, `fields: price`). Variant `PUT` now has `requirePermission('catalog.edit', 'price.edit')` at the gate, keeping the per-field checks inside. `saveVariant` split into `createVariant`/`updateVariant`.
