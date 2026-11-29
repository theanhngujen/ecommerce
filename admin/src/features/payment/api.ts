import { AdminOrder, ReconciliationPage, type ReconciliationQuery } from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Reconciliation and refund calls (ADR 0014); actions return the order as it now stands (`AdminOrder`).

export const listReconciliation = async (query: {
  status: ReconciliationQuery['status']
  page: number
  pageSize: number
}) => ReconciliationPage.parse(await adminFetch('/api/admin/reconciliation', { query }))

/** Restore the order, close the item as handled outside the system, or refund the item amount. */
export const reconciliationAction = async (
  itemId: string,
  action: 'restore' | 'resolve' | 'refund',
  body?: { note: string },
) => AdminOrder.parse(await adminFetch(`/api/admin/reconciliation/${itemId}/${action}`, { method: 'POST', body }))

/** Record a bank transfer, refund through VNPAY, settle a gateway refund, or recreate a failed one. */
export const refundAction = async (
  refundId: string,
  action: 'manual' | 'vnpay' | 'settle' | 'retry',
  body?: Record<string, unknown>,
) => AdminOrder.parse(await adminFetch(`/api/admin/refunds/${refundId}/${action}`, { method: 'POST', body }))
