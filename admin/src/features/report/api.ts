import {
  CancellationReport,
  CollectionsReport,
  ExceptionsReport,
  ReturnsReport,
  RevenueReport,
  StockReport,
  VoucherReport,
} from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Report calls (spec M7); every response is parsed with the shared schema.

/** The report period plus each tab's own filters; empty filters are `undefined` and left out of the URL. */
type Query = Record<string, string | number | undefined>

/** Pending decisions for the exceptions board (spec M7). */
export async function fetchExceptions(): Promise<ExceptionsReport> {
  return ExceptionsReport.parse(await adminFetch('/api/admin/reports/exceptions'))
}

export const getRevenueReport = async (query: Query) =>
  RevenueReport.parse(await adminFetch('/api/admin/reports/revenue', { query }))

export const getCollectionsReport = async (query: Query) =>
  CollectionsReport.parse(await adminFetch('/api/admin/reports/collections', { query }))

export const getStockReport = async (query: Query) =>
  StockReport.parse(await adminFetch('/api/admin/reports/stock', { query }))

export const getVoucherReport = async (query: Query) =>
  VoucherReport.parse(await adminFetch('/api/admin/reports/vouchers', { query }))

export const getCancellationReport = async (query: Query) =>
  CancellationReport.parse(await adminFetch('/api/admin/reports/cancellations', { query }))

export const getReturnsReport = async (query: Query) =>
  ReturnsReport.parse(await adminFetch('/api/admin/reports/returns', { query }))

/** A report as an Excel file, with the same filters as the tab. */
export const downloadReport = async (name: string, query: Query) =>
  (await adminFetch(`/api/admin/reports/${name}.xlsx`, { query, responseType: 'blob' })) as Blob
