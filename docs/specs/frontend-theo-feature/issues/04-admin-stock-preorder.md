# 04: Admin features `stock` and `preorder`

**What to build:**
- Move the stock and pre-order pages into `admin/src/features/stock/` and `admin/src/features/preorder/`.

**Blocked by:** 02

**Status:** resolved

- [x] `stock`: `stock/index`, `stock/movements`, `stock/receipts/index`, `stock/receipts/[id]`.
- [x] `preorder`: `preorders/index`, `preorders/new`, `preorders/[id]`, `preorders/attention`; PreorderCampaignForm.
- [x] API calls through each feature's `api.ts`. Where catalog data is needed (choosing variants), use what `features/catalog/index.ts` exports.
- [ ] Try: create a stock receipt, allocate arriving goods to pre-orders, create a pre-order campaign. Ran against a mock API; not yet against the real API, see below.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-28):**
- Page names: `StockPage`, `StockMovementsPage`, `StockReceiptsPage`, `StockReceiptDetailPage`, `PreordersPage`, `PreorderNewPage`, `PreorderDetailPage`, `PreorderAttentionPage`. Permissions in `routes.ts` stay as before: stock uses `STOCK_VIEW_PERMISSIONS`; pre-orders use `['order.view', 'preorder.manage']`, the new-campaign page needs `preorder.manage`, the attention page needs `order.view`.
- Catalog also exports `getProduct`, `listProducts`, `listBrands` through `index.ts`. The stock page filters by brand; the pre-order page picks a published product and its variants. No feature calls the `/api/admin/products` URL with its own code.
- `preorderLabels.ts` (import status labels, `variantLabel`) moved to `features/preorder/`, `stockLabels.ts` to `features/stock/`. `toDateTimeLocal` moved to `admin/src/shared/datetimeLocal.ts`, because both the pre-order form and the voucher form (ticket 06) use it. The web copies are deleted in ticket 08.
- Body types:
  - Stock adjustment: loose, because the quantity key is computed at runtime from `ADJUSTMENT_INPUT`.
  - Stock receipt: a draft type with `quantity: number | null`, because the form lets the API return per-line errors.
  - Pre-order campaign: shared's `PreorderCampaignUpdate`.
- Fixed the conversion script: the closing tag `</NuxtLink` was split across lines by Prettier (`</NuxtLink\n>`), so the script now replaces by tag name, without needing the `>`. The stock ledger page was fixed by hand.
- Checked locally: typecheck, lint, tests green; `vite build` passes. Docker Desktop still off, so ran Chromium (Playwright) against a mock API:
  - 8/8 pages show the right titles, with no JS errors. The receipt detail and campaign detail pages use records valid against the schema.
  - A stocktake adjustment sends `{ variantId, reason: 'stocktake', expectedOnHand: 8, note, countedQuantity: 6 }` and shows a notice.
  - Stock receipt: the first click calls `preview`, the second writes `{ supplierName, receivedOn, note, lines }` and shows a notice.
  - Campaign detail: shows variants, orders, import status. Clicking edit loads the product through catalog and shows variants not yet in the campaign. Closing the campaign sends `POST …/close` and shows a notice.
  - Not yet tried against the real API: allocating arriving goods to pre-orders and cancelling unsupplied orders.
