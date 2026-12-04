# Spec: M2 — Stock

**Status:** resolved

Sources: `docs/project-overview.md`, the Out of Scope part of spec M0+M1 (`docs/specs/m0-m1-nen-mong-danh-muc/spec.md`) and the requirements session of 2026-10-29. This is the second milestone in the M0 → M8 roadmap of phase 1 (launch).

## Problem Statement

After M0+M1, customers can see products, variants and prices, but not which items are in stock. Warehouse staff have nowhere to record arriving goods, stock counts or damaged goods, so real quantities live only in notebooks or private Excel files. Later milestones need a reliable stock source: M3 reserves goods and reduces stock on sale, M4 accepts pre-orders when goods are out of stock.

Also, the business already has a list of goods and stock quantities. Entering each product, variant and image by hand through the admin would take days, so a bulk import is needed when operations start.

## Solution

After this milestone:

- Each variant has an **on hand** quantity in a single warehouse. Every change to on hand leaves a line in an append-only **stock ledger**, recording who, when, why and the on hand after the change.
- Warehouse staff record arriving goods with a **stock receipt** (several SKU and quantity lines), and correct on hand with a **stock adjustment** carrying a reason (stocktake, damaged, lost, other).
- Customers see **In stock** or **Out of stock** for each variant and on product cards. No quantities shown. Product/Offer structured data has `availability`.
- End of milestone: **.xlsx import** creates draft products, variants and **opening stock**; **bulk image upload** attaches images to variants by the SKU in the file name.

This milestone has **no cart, reservation or sale issue** (M3) and **no pre-orders** (M4).

## User Stories

### Customers

1. As a customer, I want to see whether the variant I am choosing is in stock or out of stock, to know whether I can buy it.
2. As a customer, I want out-of-stock variants to still appear among the choices but clearly marked, to know that size or colour exists but is currently out.
3. As a customer, I want the product page to preselect an in-stock variant, so I do not have to try each option.
4. As a customer, I want product cards in categories and search to carry an "Hết hàng" (out of stock) label when every variant is out, so I do not waste time opening the page.
5. As a customer, I want in-stock products listed before out-of-stock ones, to see what I can buy first.
6. As a customer, I do not want to see exact stock quantities. (Business decision: stock quantities are not published.)

### Warehouse staff: stock and the ledger

7. As warehouse staff, I want to see the stock of every variant, search by SKU or product name, filter by product type and brand, and sort by on hand, to know what is running out.
8. As warehouse staff, I want to see the stock ledger of one variant or of the whole warehouse, filtered by movement type and time range, to cross-check when figures disagree.
9. As warehouse staff, I want each ledger line to record the on hand after the change, to trace on hand back to any point in time.
10. As the business owner, I want nobody, the owner included, to be able to edit or delete the stock ledger, so it is worth cross-checking against.

### Warehouse staff: stock receipts

11. As warehouse staff, I want to create a stock receipt with several SKU and quantity lines, plus the supplier name, arrival date and a note, to record one delivery in one go.
12. As warehouse staff, I want a stock receipt to be recorded entirely or not at all, so there are no half-recorded receipts.
13. As warehouse staff, I want to receive goods for variants of draft products, archived products or discontinued variants, because goods often arrive before going on the website and discontinued goods may still be in the warehouse.
14. As the business owner, I want stock receipts to be uneditable once recorded, with mistakes corrected by an adjustment, so history is not rewritten.
15. As warehouse staff, I want to review the list of stock receipts and each receipt's detail, to cross-check against supplier invoices.

### Warehouse staff: adjustments

16. As warehouse staff, during a stocktake I want to enter the actual count and have the system compute the difference, so I do not subtract by hand.
17. As warehouse staff, I want to record damaged or lost goods as a decreased quantity, so on hand matches reality.
18. As warehouse staff, I want an "other" reason for cases outside the list, with a mandatory note, so every stock change can always be explained.
19. As warehouse staff, I want the system to reject adjustments that would make on hand negative, so the figures stay sane.
20. As warehouse staff, I want to be told when on hand changed while I was counting (for example a stock receipt came in), so I recount instead of overwriting that receipt.

### Permissions and history

21. As the business owner, I want only people with the `stock.adjust` permission to receive and adjust stock, so nobody else changes on hand.
22. As catalog or pricing staff, I want to see stock, to advise and set prices realistically.
23. As the business owner, I want every stock receipt and adjustment in the audit log, to look them up in the same place as other actions.

### Import and bulk images

24. As staff, I want to download an .xlsx template generated from the current attribute schemas, one sheet per product type, with dropdowns for brands, categories and enum values, so I fill it in without mistakes.
25. As staff, I want to upload the file for a preview: the system reports errors by row and column without writing anything, so I fix the file before recording for real.
26. As staff, I want recording to happen only when the whole file is valid, so I never have to clean up a half-done import.
27. As staff, I want the import to create new products as drafts with variants and opening stock, so I can then add images, review, and publish.
28. As staff, I want rows whose SKU already exists to be used only for opening stock, without changing the existing product's information, so content already written is not overwritten by mistake.
29. As the business owner, I want opening stock to be recordable only once per variant, so an import run twice by mistake does not double the stock.
30. As the business owner, I want the import not to become a back door for changing prices or stock: price columns need `price.edit`, the opening stock column needs `stock.adjust`.
31. As staff, I want to choose many image files named `<SKU>.jpg` or `<SKU>_<n>.jpg` and have the system attach them to the right product and variant, so I do not upload one image at a time.
32. As staff, I want image files matching no SKU to be reported and skipped while the other files still upload, so one misnamed file does not block the batch.

### SEO

33. As the business owner, I want the Product/Offer structured data to carry an accurate `availability`, so Google shows the right stock status.

## Implementation Decisions

### The stock model

- **A single warehouse**, with no warehouse or bin table. When several warehouses are needed (phase 3), add a column to the ledger and stock tables.
- An `on_hand INTEGER NOT NULL DEFAULT 0` column on `product_variant`, with a check constraint `on_hand >= 0`. This is the official source of on hand; M3 will add `reserved` beside it.
- The **stock ledger** table `stock_movement`, append-only (a trigger blocks UPDATE, DELETE, TRUNCATE as for `audit_log`). Each line has:
  - the variant, an increasing `seq` for stable ordering;
  - the kind `receipt | adjustment | opening`;
  - `quantity` (non-zero, signed: positive increases, negative decreases) and `on_hand_after`;
  - the stock receipt (for `receipt`), the adjustment reason (for `adjustment`), a note;
  - the staff member, the timestamp.
- Adjustment reasons are a fixed enum: `stocktake`, `damaged`, `lost`, `other` (note mandatory).
- Every on hand change goes through a single function in the stock module. It locks the variant rows `FOR UPDATE` in id order (avoiding deadlocks when a receipt has several lines), updates `on_hand` and writes the ledger line in the same transaction as the audit (`audited()`, ADR 0003). M3 and M6 will add new movement kinds through this same function.
- Stock belongs to the warehouse, independent of the display lifecycle: receipts and adjustments work for every variant, including those of draft or archived products and discontinued variants.
- No cost recorded yet (GLOSSARY "Cost").

### Stock receipts

- A `stock_receipt` table, append-only: supplier name (free text), arrival date, note, creator, timestamp. The receipt's lines are the `stock_movement` lines of kind `receipt` pointing at it.
- Each line has a positive integer quantity. A SKU may not repeat within one receipt. A nonexistent SKU is reported per line (`lines.<i>.sku`).
- Recording a receipt is one transaction and one `stock.receipt.create` audit record (after: supplier, date, the SKU lines, quantities, on hand after).
- No endpoint edits or deletes a receipt. Mistakes are corrected by an adjustment.

### Adjustments

- One adjustment applies to one variant:
  - `stocktake`: sends `countedQuantity` (the actual count, `>= 0`); the system computes the difference. A count equal to the current on hand writes nothing and returns 200 (CODING_STANDARDS: no change, no write).
  - `damaged`, `lost`: send a positive integer `quantity` as the decrease.
  - `other`: sends a non-zero signed `quantity`; `note` is mandatory.
- Every adjustment request carries `expectedOnHand`, the on hand when the staff member opened the form. If the current on hand differs, return 409 `CONFLICT` with the new on hand, writing nothing.
- A result that would make on hand negative returns 409, with a per-field error.
- Audit `stock.adjust` (before/after: SKU, on hand, reason, note).

### Opening stock

- The movement kind `opening`, recordable only when the variant **has no ledger line yet**. This condition is checked under the variant row lock. After that every change goes through a stock receipt or an adjustment.
- M2 records opening stock only through the import. Opening stock of 0 or empty records nothing.
- Audit `stock.opening`.

### Permissions

- Add the `stock.adjust` permission, granted to `warehouse`; the owner has everything. Recorded in the role table in `api/src/auth/permissions.ts` and the `Permission` enum in `@ecommerce/shared`.
- Viewing stock, the ledger and stock receipts: `requirePermission('catalog.edit', 'price.edit', 'stock.adjust')`.
- Creating stock receipts, adjustments: `stock.adjust`.

### API

- `GET /api/admin/stock`: variants with product, brand, product type, status and `onHand`. Search by SKU or product name, filter by product type, brand, variant status; sort by on hand ascending/descending or by name; paged.
- `GET /api/admin/stock/movements`: the stock ledger, filtered by variant, kind, time range; newest first; paged.
- `POST /api/admin/stock/receipts`, `GET /api/admin/stock/receipts`, `GET /api/admin/stock/receipts/:id`.
- `POST /api/admin/stock/adjustments`.
- The admin product detail (`AdminProductDetail`) also returns `onHand` for each variant, so the product editor shows stock (read-only, with a link to that variant's ledger).
- Input and output schemas live in `@ecommerce/shared` (new file `stock.ts`).

### Customer side

- **A deliberate exception to the snapshot rule** (ADR 0006): availability is not in `product_version.snapshot` but read directly from `product_variant.on_hand`, only for variants present in the published snapshot. Update the "Published snapshot" section of `CODING_STANDARDS.md` to record this exception.
- Customers see only a boolean: a variant is in stock when `on_hand > 0`; a product is in stock when at least one variant in the snapshot is in stock. The public API never returns quantities.
- `PublicProduct.variants[]` gains `inStock: boolean`; `ProductCard` gains `inStock: boolean`.
- Product page:
  - Each out-of-stock variant option is greyed out with "Hết hàng", but still selectable.
  - Without `?sku=` (or with a wrong SKU), preselect the first in-stock variant; if all are out, preselect the first variant as now.
  - Show "Còn hàng" (in stock) or "Hết hàng" next to the selected variant's price.
- Product cards (`ProductCardGrid`): a "Hết hàng" label when the product is out of stock. The "from X" price keeps its current calculation (the lowest price among variants on sale, from the snapshot), independent of stock.
- Search and listings (`api/src/catalog/search.ts`): the sort order is SKU match first (as now), then **in stock before out of stock**, then the customer's chosen sort. Facets and totals unchanged. No "in stock only" filter yet.
- The existing `swr: 60` cache of `/san-pham/**` and `/danh-muc/**` stays: availability on the website may lag by up to about 60 seconds. The exact stock check at checkout is M3's job.

### SEO

- `web/app/utils/seo.ts`: `Offer` has `availability` `https://schema.org/InStock` or `OutOfStock` per variant. For `AggregateOffer`, `availability` is `InStock` when at least one variant is in stock.

### Admin

- A new **Kho** (Warehouse) menu group: Tồn kho (stock list, filters, an adjust button opening a per-variant form), Phiếu nhập (stock receipts: list, creating a receipt with lines added by SKU, detail), Sổ xuất nhập (stock ledger). New audit action names are added to `web/app/utils/auditLabels.ts`.
- Menu items show by permission like existing pages (`useAdminSession().can`).

### .xlsx import

- The `exceljs` library in the API, used to generate the template (with data validation for dropdowns) and to read uploaded files.
- `GET /api/admin/import/template`: a template generated from current data, **one sheet per product type**. Each row is a variant; rows with the same `slug` belong to the same product. Columns:
  - product level: slug, name, brand, category, model code, description, usage/care instructions, origin statement, ground shipping only, and one column per product-level attribute in the schema;
  - variant level: SKU, one column per variant-level attribute, price, compare-at price, opening stock.

  Size charts, policy pages, commitments and images are not in the file.
- Brands and categories are matched by name (dropdowns come from existing data; categories include only those of the sheet's product type). The import creates no new brands or categories. multi_enum values are separated by `;`.
- Two steps, with no state kept between them:
  - `POST /api/admin/import/preview` (multipart): checks the whole file and returns the number of products and variants to be created, the number of variants receiving opening stock, and a list of errors `{ sheet, row, column, message }`. Writes nothing.
  - `POST /api/admin/import/commit` (multipart, sending the same file again): rechecks in one transaction under the same locks as normal writes (attribute schema `FOR SHARE`, variants `FOR UPDATE`), then writes everything. Any error means nothing is written and errors are returned as in the preview.
- Rows whose SKU **does not exist**: create the product (if the slug is new) as a **draft** and the variant, checked under exactly M1's rules (attributes per schema, unique SKU, unique combination, compare-at price `>=` price). A slug that already belongs to an existing product is an error (the import does not add variants to existing products). Rows with the same slug must agree on every product-level column.
- Rows whose SKU **already exists**: only the opening stock column is used, under the one-time rule above; a variant that already has ledger lines is a per-row error. Other columns are ignored, and the preview lists these rows as "opening stock only" warnings.
- Permissions: `catalog.edit` required. A file with any price cell filled also needs `price.edit`; with any opening stock cell filled also needs `stock.adjust`. Missing permissions return 403 for the whole file, with the reason.
- Limits of 2,000 variant rows and 5 MB per file; real MIME check as in the media module.
- Audit: exactly M1's actions for each object created (`catalog.product.create`, `catalog.variant.create`, `price.change`) and `stock.opening`, in the same transaction. Plus one summary `catalog.import` record (file name, number of products, variants, opening stock) to filter the audit by import run.
- Admin: an Import page with template download, file selection, a preview results table, and a confirm button enabled only when there are no errors.

### Bulk images by SKU

- `POST /api/admin/images/by-sku` (multipart, one file per request), permission `media.upload`. File names `<SKU>.<ext>` or `<SKU>_<n>.<ext>`, SKU matched case-insensitively.
- The image is attached to that SKU's product and tied to that variant, appended after existing images. Order among images of the same SKU follows `n` (no `n` means 0). Image processing and file checks reuse the existing media module (webp sizes, EXIF stripped, MIME and size checks). Audited like single image uploads.
- The admin sends files one by one, shows progress, and finally lists failed files (no matching SKU, wrong format, too large). No all-or-nothing: each file is independent.

## Testing Decisions

- M0+M1's seam stays: HTTP through supertest on a real Postgres (Testcontainers); storage and mailer are in-memory fakes. `prisma` in tests only sets up state; results are checked through HTTP (CODING_STANDARDS "Tests").
- Behaviours that must be tested:
  - **Stock receipts:** a receipt increases on hand and creates ledger lines with the right `on_hand_after`; a nonexistent or repeated SKU gives a per-line error and no line is recorded; receiving works for variants of draft products and discontinued variants; there is no way to edit or delete a receipt.
  - **Adjustments:** a stocktake computes the right difference; a stocktake equal to current on hand writes no ledger line or audit; damaged/lost decrease correctly; `other` without a note is rejected; going negative gives 409; a mismatched `expectedOnHand` gives 409 and writes nothing.
  - **Stock ledger:** no way to edit or delete (trigger); filtering by variant, kind, time.
  - **Concurrency:** two concurrent receipts for the same variant give the right total; two concurrent decreases do not make on hand negative.
  - **Permissions:** without `stock.adjust`, no receipts or adjustments (403); with `catalog.edit` or `price.edit`, stock is viewable; the audit has every record.
  - **Customer side:** the public API returns the right `inStock` and never leaks quantities; out-of-stock products are still in search, after in-stock products; stock changes do not create a new product version; variants not in the snapshot do not affect the product's `inStock`.
  - **Import:** a valid file creates draft products, variants, prices, opening stock; one bad row means nothing is written; the preview writes nothing; opening stock for a variant with ledger lines is an error; a slug matching an existing product is an error; missing `price.edit` or `stock.adjust` with the matching column filled gives 403; attributes violating the schema are reported at the right sheet, row and column; exceeding the row limit is rejected.
  - **Images by SKU:** correct file names attach to the right variant in the right order; a nonexistent SKU is an error; without `media.upload`, 403.
- `scripts/smoke.ts`: add checks for the in stock/out of stock label on the product page and `availability` in the JSON-LD (CODING_STANDARDS "Web").
- No E2E yet; Playwright starts at M3 as planned.

## Out of Scope

- Cart, reservation, sale issue, stock check at checkout (M3). Pre-orders when out of stock (M4). Returning goods to stock from returns and failed deliveries (M6).
- Multiple warehouses, bins, warehouse transfers (phase 3).
- Cost, stock movement reports, exporting stock to Excel (M7).
- A supplier directory, attaching files to stock receipts.
- Low-stock alerts for staff; back-in-stock notices for customers (phase 2); showing "only N left".
- An "in stock only" filter on the website.
- Importing updates to information or prices of existing products; importing brands, categories, size charts, policies, commitments.

## Further Notes

- The decision to read stock directly rather than from the snapshot is recorded in `docs/adr/0006-ton-kho-doc-truc-tiep-khong-qua-snapshot.md` (2026-10-29).
- New terms (stock ledger, stock receipt, stock adjustment, opening stock, in stock/out of stock) were added to `GLOSSARY.md`. Note the GLOSSARY separates **Out of stock** (on hand is 0) from **Discontinued** (the variant is no longer sold).
- Migrations follow M1's convention: SQL written by hand, `schema.prisma` kept in sync.
- Confirmed (2026-11-23, the user deciding for the business owner): keep the figures and content below as they are.
  - the list of adjustment reasons (stocktake, damaged, lost, other);
  - stock quantities not published, and out-of-stock products sorted after;
  - the import limits of 2,000 rows and 5 MB.
- Spec M0+M1 wrote the roadmap as "M0 → M9"; the actual roadmap ends at M8 (chatbot).
