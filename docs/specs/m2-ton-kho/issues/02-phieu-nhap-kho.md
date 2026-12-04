# 02: Stock receipts

**What to build:**
- Staff with the `stock.adjust` permission record an arriving delivery with a stock receipt: several SKU and quantity lines, plus the supplier name, arrival date and a note. The receipt is recorded entirely or not at all.
- Receipts cannot be edited or deleted; mistakes are corrected with an adjustment (ticket 01).
- Staff view the receipt list and each receipt's detail to cross-check against supplier invoices.

**Blocked by:** 01 (Stock per variant, adjustments and the stock ledger)

**Status:** resolved

- [x] Migration: a `stock_receipt` table (supplier name as free text, arrival date, note, creator, timestamp), append-only through a trigger; `stock_movement` lines of kind `receipt` reference the receipt (mandatory for `receipt`, empty for other kinds)
- [x] `POST /api/admin/stock/receipts` (needs `stock.adjust`): each line's quantity is a positive integer; a nonexistent or repeated SKU gives a per-line error (`lines.<i>.sku`) and no line is recorded. Goes through ticket 01's stock change function. Works for every variant, including those of draft or archived products and discontinued variants
- [x] One receipt is one transaction and one `stock.receipt.create` audit record (supplier, date, SKU lines, quantities, on hand after)
- [x] `GET /api/admin/stock/receipts` (paged, newest first) and `GET /api/admin/stock/receipts/:id`, with the same view permission as the stock page. The stock ledger includes the receipt id for lines of kind `receipt`
- [x] No endpoint edits or deletes a receipt
- [x] Admin: in the **Kho** group, a Stock receipts page with the list, a creation form (adding lines by SKU, showing the product name and current on hand of the SKU just entered) and a detail page. Receipt ledger lines link to the receipt. Audit label for `stock.receipt.create`
- [x] HTTP tests for:
  - creating a receipt increases on hand and creates ledger lines with the right `on_hand_after`;
  - one nonexistent or repeated SKU means no line is recorded;
  - receiving works for variants of draft products and discontinued variants;
  - two concurrent receipts for the same variant give the right total;
  - without `stock.adjust`, 403;
  - there is no way to edit or delete a receipt

**Implementation decisions (2026-10-29):**
- Migration `20261029000200_stock_receipts`; route `api/src/routes/admin-stock-receipts.ts` mounted at `/api/admin/stock/receipts` (before `/stock`). Shared schemas: `StockReceiptRequest`, `StockReceipt`, `StockReceiptPage`, `StockReceiptQuery`; `StockMovement` gains `receiptId`. `Sku` in `@ecommerce/shared` is exported for reuse in receipt lines.
- The supplier name is mandatory (at most 200 characters); the arrival date is `YYYY-MM-DD`, stored as DATE; at most 500 lines per receipt.
- SKUs are checked before the transaction (variants are never deleted, so there is no gap); errors return 400 with every bad line at once. `StockChange` gains `receiptId`.
- Receipts have no `updated_at`: append-only through a trigger like the stock ledger. They have a `seq` for stable list ordering.
- Shared stock test helpers moved to `api/test/support/stock.ts`.
- Admin `/admin/stock/receipts` (list, a creation form looking up the name and on hand as the SKU is entered) and `/admin/stock/receipts/:id`; the stock ledger has a "xem phiếu" (view receipt) link. Not yet looked at.
