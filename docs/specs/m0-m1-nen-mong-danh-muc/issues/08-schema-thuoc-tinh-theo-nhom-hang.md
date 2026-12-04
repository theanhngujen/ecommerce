# 08: Attribute schemas per product group

**What to build:**
- Each product group has its own attribute schema, seeded from the table in section 3.1 of `docs/project-overview.md`. For example: footwear has size system, size, colour, material; fragrance has volume, concentration, scent family.
- The owner or staff with permission view and edit the schema in the admin.
- The system has a validator checking data against the schema, returning per-field errors. Ticket 09 uses this validator for products and variants.

**Blocked by:** 07 (Brands and the category tree)

**Status:** resolved

- [x] Each attribute definition has:
  - a stable key, a Vietnamese label;
  - type `enum | multi_enum | text | number | boolean`;
  - required or not, a list of allowed values (for enum types), a unit (for number);
  - level `product | variant`;
  - whether used as a filter, display order
- [x] Schemas seeded for all 5 product groups; rerunning the seed creates no duplicates
- [x] All 5 product groups' schemas have a product-level attribute `gioi_tinh` (gender), type `enum` with values Nam / Nữ / Unisex (men / women / unisex), `filterable` (ADR 0004)
- [x] The model code is a general product field (ticket 09), not in the attribute schema of the watch group or any other
- [x] The validator rejects: missing required fields, wrong types, enum values not in the list, keys not in the schema. Errors use the per-field error structure
- [x] Editing a schema requires `catalog.edit` and writes an audit with the schema before and after
- [x] The schema change rules are in place: adding a required attribute, removing an attribute or removing enum values must pass a check for violating products. This ticket has no products yet so the check always passes; ticket 09 adds tests for the case with violating products
- [x] The public API returns a product group's schema, for the website to show labels and filters
- [x] The admin has a screen to view and edit each product group's schema
- [x] HTTP tests for:
  - each kind of validation error, through a test endpoint or the schema edit endpoint;
  - editing a schema writes an audit;
  - permission checks

**Implementation decisions (2026-10-23):**
- Storage: table `attribute_schema`, one row per product group (primary key `product_type`), column `attributes` JSONB being an array of definitions in display order. Display order is the order in the array, with no separate `sortOrder` field. Editing a schema replaces the whole array.
- Definition shape (`AttributeDefinition` in `shared/src/attributes.ts`, a union on `type`): `{ key, label, type, required, level: 'product' | 'variant', filterable }`, plus `options: string[]` for `enum`/`multi_enum`, `unit: string | null` for `number`. Keys match `^[a-z][a-z0-9_]*$`, unique within a schema. Enum values are the display strings themselves (e.g. `Nữ`, `Eau de Parfum`), with no separate code/label pair.
- The seed lives in migration `20261025000800_attribute_schemas` (`INSERT … ON CONFLICT DO NOTHING`), so every DB, test DBs included, has all 5 schemas; rerunning creates no duplicates and does not overwrite schemas the owner has edited. Seeded attributes: footwear `gioi_tinh, he_size, size, mau, chat_lieu`; clothing `gioi_tinh, size, mau, chat_lieu, phom_dang`; watches `gioi_tinh, kich_thuoc_mat (mm), chat_lieu, loai_bo_may`; bags `gioi_tinh, kich_thuoc, mau, chat_lieu, kieu_dang, phu_kien_di_kem`; fragrance `gioi_tinh, dung_tich (ml, variant level), nong_do, nhom_huong (multi_enum), dang_dong_goi (variant level)`. Size and colour are variant-level `text`. Model code, size chart/size guide and care instructions are general product fields (ticket 09); warranty is not in the schema (ADR 0005). **Needs owner confirmation** of the seeded enum value lists (size systems, fits, movement types, bag styles, concentrations, scent families, packaging types) and of leaving size and colour as free text.
- The `gioi_tinh` invariant (ADR 0004): every schema must have a product-level `gioi_tinh`, type `enum` with exactly the three values Nam / Nữ / Unisex, `filterable`. Only its label, `required` and position can change; a violation is 400 on field `attributes`.
- Validator: `checkAttributes(definitions, level, input, path = 'attributes')` in `@ecommerce/shared` (usable by the web for forms), returning `{ ok: true, values }` or `{ ok: false, fields }`; the API side uses `assertAttributes(...)` in `api/src/catalog/attribute-schemas.ts`, throwing 400 `VALIDATION_ERROR` with `fields` of the form `<path>.<key>`. Only attributes of the given level are checked: a key belonging to the other level also counts as "not in the schema". `null`, empty strings and empty arrays count as blank; the returned values drop blank fields and trim text. `multi_enum` rejects duplicate values.
- For ticket 09: read the schema with `lockAttributeSchema(tx, productType, 'share')` when writing products/variants (schema edits use `'update'`, i.e. `FOR UPDATE` on the schema row), so products cannot slip past the violation check while a schema is changing. `findViolatingProducts(tx, productType, definitions)` currently always returns `[]`; ticket 09 implements its body by checking every product and variant of the product group against the new schema. Every schema edit with a change goes through this step (no change is classified as "safe"), so adding a required attribute, removing an attribute, removing enum values, changing type or changing level are all blocked when there is violating data. Violations give 409 `CONFLICT`, one `fields` entry per product with `path: products.<id>`.
- Admin API (needs `catalog.edit`, an existing permission, for both viewing and editing): `GET /api/admin/attribute-schemas` (all 5 groups in `ProductType` order), `GET|PUT /api/admin/attribute-schemas/:productType` (body `{ attributes }`), `POST /api/admin/attribute-schemas/:productType/validate` (body `{ level, attributes }`, returns the normalised `{ attributes }`; a test endpoint, also usable for forms). Edits write the audit `catalog.attribute_schema.update`, `entityType: 'attribute_schema'`, `entityId` the product group, `before`/`after` being `{ attributes }`; saving exactly the current schema writes nothing.
- Public API: `GET /api/attribute-schemas/:productType` returns `AttributeSchema` (`{ productType, attributes }`). No customer page uses it yet so `scripts/smoke.ts` is unchanged.
- Admin page `/admin/attribute-schemas`: choose a product group, edit the attribute table (add, remove, move up/down), row errors shown next to the row.
- Still open: changing an attribute's key counts as removing and adding a new one; there is no key rename that keeps data. No optimistic locking: two people editing the same schema means whoever saves last overwrites.
