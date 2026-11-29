import {
  StockItem,
  StockMovementPage,
  StockPage,
  StockReceipt,
  StockReceiptPage,
  StockReceiptPreview,
} from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Stock calls to /api/admin/stock/...; every response is parsed with the shared schema.

/** Filters as the pages build them: empty filters are `undefined` and left out of the URL. */
type Query = Record<string, string | number | undefined>

export const listStock = async (query: Query) => StockPage.parse(await adminFetch('/api/admin/stock', { query }))

/**
 * Body built from the reason's input field (`ADJUSTMENT_INPUT`), so its key is only known at runtime; the API validates
 * it against `StockAdjustmentRequest` and returns field errors (409 with current stock in `details`).
 */
export const adjustStock = async (body: Record<string, unknown>) =>
  StockItem.parse(await adminFetch('/api/admin/stock/adjustments', { method: 'POST', body }))

export const listStockMovements = async (query: Query) =>
  StockMovementPage.parse(await adminFetch('/api/admin/stock/movements', { query }))

export const listStockReceipts = async (query: Query) =>
  StockReceiptPage.parse(await adminFetch('/api/admin/stock/receipts', { query }))

export const getStockReceipt = async (id: string) =>
  StockReceipt.parse(await adminFetch(`/api/admin/stock/receipts/${id}`))

/**
 * The receipt form as typed: empty quantities are `null`, and the API answers with per-line field errors
 * (`StockReceiptPreviewRequest`, `StockReceiptRequest`).
 */
type ReceiptDraft = { lines: { sku: string; quantity: number | null }[] }

export const previewStockReceipt = async (body: ReceiptDraft) =>
  StockReceiptPreview.parse(await adminFetch('/api/admin/stock/receipts/preview', { method: 'POST', body }))

export const createStockReceipt = async (
  body: ReceiptDraft & { supplierName: string; receivedOn: string; note: string },
) => StockReceipt.parse(await adminFetch('/api/admin/stock/receipts', { method: 'POST', body }))
