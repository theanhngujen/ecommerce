import { AdminOrder, AdminOrderPage, type CancelPaidOrderRequest } from '@ecommerce/shared'
import type { z } from 'zod'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Order calls to /api/admin/orders/...; every action returns the order as it now stands (`AdminOrder`).

const orders = '/api/admin/orders'

/** Filters as the list page builds them: empty filters are `undefined` and left out of the URL. */
export const listOrders = async (query: Record<string, string | number | undefined>) =>
  AdminOrderPage.parse(await adminFetch(orders, { query }))

export const getOrder = async (code: string | number) => AdminOrder.parse(await adminFetch(`${orders}/${code}`))

/** Cancels an unpaid order. */
export const cancelOrder = async (code: string | number) =>
  AdminOrder.parse(await adminFetch(`${orders}/${code}/cancel`, { method: 'POST' }))

/** Cancels a paid order and proposes the refund (spec M6a). */
export const cancelPaidOrder = async (code: string | number, body: z.input<typeof CancelPaidOrderRequest>) =>
  AdminOrder.parse(await adminFetch(`${orders}/${code}/cancel-paid`, { method: 'POST', body }))

/** One fulfillment step: `prepare`, `hand-over` (carrier, tracking number), `deliver`, `fail`, `redeliver`, … */
export const fulfillmentStep = async (code: string | number, step: string, body?: Record<string, unknown>) =>
  AdminOrder.parse(await adminFetch(`${orders}/${code}/${step}`, { method: 'POST', body }))
