# 04: Importing products and variants from an .xlsx file

**What to build:**
- Staff download an .xlsx template generated from current data: one sheet per product type, columns generated from the attribute schemas, with dropdowns for brands, categories and enum values.
- Staff upload the file for a preview: the system reports errors by sheet, row and column without writing anything. When the file is valid, staff confirm to record everything; one error means nothing is recorded.
- The import creates new products as drafts with variants and prices. It does not change existing products.

This ticket has no opening stock column yet; ticket 05 adds it.

**Blocked by:** none (builds on M0+M1)

**Status:** resolved

- [x] Add `exceljs` to the API
- [x] `GET /api/admin/import/template` (needs `catalog.edit`): one sheet per product type; each row is a variant, rows with the same `slug` belong to one product. Columns:
  - product level: slug, name, brand, category, model code, description, usage/care instructions, origin statement, ground shipping only, one column per product-level attribute;
  - variant level: SKU, one column per variant-level attribute, price, compare-at price.

  Data validation: brand, category (only the sheet's product type's categories), enum, boolean. multi_enum values separated by `;`. Size charts, policies, commitments and images are not in the file
- [x] `POST /api/admin/import/preview` (multipart): checks the whole file and returns the number of products and variants to be created, a list of errors `{ sheet, row, column, message }` and warnings. Writes nothing
- [x] `POST /api/admin/import/commit` (multipart, sending the same file again): rechecks in one transaction under the same locks as normal writes (attribute schema `FOR SHARE`, the category lock), then records everything; any error means nothing is recorded and errors are returned as in the preview. No state kept between the two steps
- [x] Recording rules:
  - new products are always `draft`; checked under exactly M1's rules (attributes per schema, unique SKU, unique combination within the product, `price > 0`, compare-at price `>=` price);
  - brands and categories are matched by name; no new brands or categories are created;
  - a slug that already belongs to an existing product is an error (the import does not add variants to existing products);
  - rows with the same slug must agree on every product-level column;
  - rows whose SKU already exists: nothing created; the preview lists them as an "SKU already exists, skipped" warning (ticket 05 uses these rows for opening stock)
- [x] Permissions: `catalog.edit` required; with any price cell filled, `price.edit` also required, otherwise 403 for the whole file with the reason
- [x] Limits of 2,000 variant rows and 5 MB; real MIME check as in the media module
- [x] Audit in the same transaction: `catalog.product.create`, `catalog.variant.create`, `price.change` for each object as in M1, and one summary `catalog.import` record (file name, number of products, number of variants)
- [x] Admin **Import** page: template download, file selection, a preview results table (errors and warnings by sheet, row, column), a confirm button enabled only with no errors. Audit label for `catalog.import`
- [x] HTTP tests for:
  - the template has the right sheets and columns for the current schemas;
  - a valid file creates draft products, variants and prices; the preview writes nothing;
  - one bad row means the commit writes nothing;
  - attributes violating the schema are reported at the right sheet, row, column;
  - a slug matching an existing product, a nonexistent brand or category, and a category of another product type are all errors;
  - a price cell without `price.edit` gives 403;
  - exceeding the row limit or a non-.xlsx file is rejected

**Implementation decisions (2026-10-29):**
- Module `api/src/catalog/import.ts` (`loadReference`, `buildTemplate`, `readWorkbook`, `planImport`, `hasPrices`), route `api/src/routes/admin-import.ts`: `GET /api/admin/import/template`, `POST /api/admin/import/preview`, `POST /api/admin/import/commit` (multipart, field `file`). Shared schemas in `shared/src/import.ts` (`ImportPreview`, `ImportResult`, `ImportIssue`, `IMPORT_MAX_ROWS`).
- Column headers have the form `<label>[ *] [<key>]`; the key in square brackets is what is read back, so users can change labels or column order and still be read correctly. Product-level attributes have keys `sp.<key>`, variant-level `bt.<key>`, so they never clash with fixed columns. Ticket 05 adds the `openingStock` column the same way.
- **Categories are written as a path** from the product type root (`Sneaker > Chạy bộ`), because category names and brand names have **no unique constraint** (unlike what the spec assumed). Duplicate names are reported as errors, never guessed. Matching is case-insensitive.
- Dropdown lists live in a hidden `Danh sách` (lists) sheet (avoiding the 255-character limit of in-cell lists), applied over a 2,000-row range. exceljs 4.4 lacks a type declaration for `worksheet.dataValidations`, so the module adds one.
- Committing with errors returns 400 `VALIDATION_ERROR`, with `fields[].path` in the form `<sheet> / <row> / <column>`; the admin re-runs the preview to show the error table.
- `audited()` gains `options.timeout` and lets `audit()` take an array (written with `createMany`). The import uses a 120-second timeout; products and variants are written with `createMany`.
- Missing `price.edit` when the file has a price cell filled gives 403 right at the file-reading step, for both preview and commit. Price cells accept numbers or strings with thousands separators (`3.500.000`). multi_enum is separated by `;`; booleans and "Chỉ giao đường bộ" (ground shipping only) accept `Có`/`Không` (yes/no).
- Admin `/admin/import` (menu "Import từ Excel", permission `catalog.edit`). Audit label `catalog.import`, entity type `import`.
- The template has not been opened in real Excel; tests read it back with exceljs.
- After code review (2026-10-29): the same slug in two sheets is an error already at preview (previously it slipped through to commit and became a 409 with the wrong cause). A commit that creates nothing (every row has an existing SKU) returns 200 `{ products: 0, variants: 0 }` and writes no audit.
- User decision (2026-10-29): the price permission check **stays as is**: a price cell on any row (including rows skipped because the SKU exists) requires `price.edit`. A file with no worksheet (for example a renamed .docx; previously it slipped through and returned "0 products, no errors") is rejected with "File phải là Excel .xlsx" (the file must be Excel .xlsx); an Excel file with no product type sheet is rejected with guidance to use the template.
