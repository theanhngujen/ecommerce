import {
  AdminBrandList,
  AdminOrderPage,
  AdminProductList,
  AdminSupportPage,
  AuditPage,
  PreorderAttention,
  ReconciliationPage,
} from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Dashboard reads. Lists default to the packing queue and open items, so counts are `total` with `pageSize` 1.

export const countOrdersToPick = async () =>
  AdminOrderPage.parse(await adminFetch('/api/admin/orders', { query: { pageSize: 1 } })).total

export const countReconciliation = async () =>
  ReconciliationPage.parse(await adminFetch('/api/admin/reconciliation', { query: { pageSize: 1 } })).total

export const countPreorderAttention = async () =>
  PreorderAttention.parse(await adminFetch('/api/admin/preorder-campaigns/attention')).total

export const countSupportRequests = async (query: { unassigned: 'true' } | { status: 'awaiting_staff' }) =>
  AdminSupportPage.parse(await adminFetch('/api/admin/support-requests', { query: { ...query, pageSize: 1 } })).total

export const listProducts = async () => AdminProductList.parse(await adminFetch('/api/admin/products'))

export const listBrands = async () => AdminBrandList.parse(await adminFetch('/api/admin/brands'))

export const recentAudits = async () =>
  AuditPage.parse(await adminFetch('/api/admin/audit', { query: { pageSize: 5 } }))
