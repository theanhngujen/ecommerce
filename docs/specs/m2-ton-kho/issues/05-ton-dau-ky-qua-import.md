# 05: Opening stock through the import

**What to build:**
- The import file gains an opening stock column. The import records opening stock for newly created variants and for existing variants (rows whose SKU already exists).
- Opening stock can be recorded only once per variant: when the variant has no line in the stock ledger yet. Running an import again by mistake does not double the stock.

**Blocked by:** 01 (Stock per variant, adjustments and the stock ledger), 04 (Importing products and variants from an .xlsx file)

**Status:** resolved

- [x] The template gains an opening stock column (integer `>= 0`) at variant level
- [x] Opening stock is recorded through ticket 01's stock change function, kind `opening`, only when the variant has no ledger line yet; the condition is checked under the variant row lock. A variant with ledger lines is a per-row error. An empty cell or 0 records nothing
- [x] Rows whose SKU already exists: only the opening stock column is used; other columns are ignored and the preview lists them as an "opening stock only" warning. The preview also returns the number of variants that will receive opening stock
- [x] With any opening stock cell filled, `stock.adjust` is also required; otherwise 403 for the whole file with the reason
- [x] A `stock.opening` audit record for each variant in the same transaction; the `catalog.import` record also gains the number of variants given opening stock. Audit label `stock.opening`; the Stock ledger page shows the "Tồn đầu kỳ" (opening stock) kind
- [x] HTTP tests for:
  - the import creates new variants with opening stock; the ledger has one `opening` line with the right `on_hand_after`;
  - existing SKU without ledger lines: opening stock is recorded, product information unchanged;
  - a variant that already has ledger lines (adjustment, stock receipt or earlier opening stock) is an error and the whole file is not recorded;
  - running the same file a second time fails, stock unchanged;
  - an opening stock cell without `stock.adjust` gives 403

**Implementation decisions (2026-10-29):**
- The column with key `openingStock` ("Tồn đầu kỳ") comes after "Giá hãng" (compare-at price). Cells accept integers from 0 to 1,000,000, read like price cells (thousands separators accepted).
- `changeStock` lets `plan` be async, to check "no ledger lines yet" while holding the variant lock. The preview also checks (counting `stockMovements` of existing SKUs), but only to report early; the deciding check is the one under the lock at commit.
- `ImportPreview` and `ImportResult` gain `openingStocks`. Commit returns 201 when it creates products or records opening stock, 200 when nothing changed.
- Rows whose SKU exists: with opening stock, the warning "chỉ ghi tồn đầu kỳ, các cột khác được bỏ qua" (opening stock only, other columns ignored); empty or 0 keeps ticket 04's "dòng này được bỏ qua" (this row is skipped) warning.
- The `stock.opening` audit has only `after` (`sku`, `onHand`), because before it on hand is always 0 with no ledger lines.
- After code review (2026-10-29): two rows with the same existing SKU used to record opening stock twice (the duplicate SKU check ran only for new SKUs); now every row goes through the same duplicate SKU check, with a test. `planImport` returns one `openings` list (by SKU) for both new and existing variants; the route maps SKUs to ids and records through `recordOpeningStocks`. `fileHasErrors` was renamed to `invalidImportFile`.
