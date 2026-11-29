import {
  AdminSupportPage,
  AdminSupportRequest,
  ExchangeOptions,
  ReturnWindowList,
  type ReturnWindowItem,
} from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Support request calls (spec M6b) and return windows; request actions return the request as it now stands.

const requests = '/api/admin/support-requests'

/** Filters as the list page builds them: empty filters are `undefined` and left out of the URL. */
export const listSupportRequests = async (query: Record<string, string | number | undefined>) =>
  AdminSupportPage.parse(await adminFetch(requests, { query }))

export const getSupportRequest = async (code: string | number) =>
  AdminSupportRequest.parse(await adminFetch(`${requests}/${code}`))

/**
 * Creates a request on behalf of a customer. The form builds `kind` and `lines` from what was picked; the API checks
 * it against `AdminCreateSupportRequest` (a union by kind).
 */
export const createSupportRequest = async (body: Record<string, unknown>) =>
  AdminSupportRequest.parse(await adminFetch(requests, { method: 'POST', body }))

/** Exchangeable variants per line of a delivered order. */
export const exchangeOptions = async (orderCode: string) =>
  ExchangeOptions.parse(await adminFetch(`${requests}/exchange-options`, { query: { orderCode } }))

/**
 * One action on a request: `take`, `assign`, `messages`, `status`, and the return, exchange and warranty steps
 * (`receive-return`, `warranty-outcome`, …). Each takes its own body; the API validates it.
 */
export const supportAction = async (code: string | number, action: string, body?: Record<string, unknown>) =>
  AdminSupportRequest.parse(await adminFetch(`${requests}/${code}/${action}`, { method: 'POST', body }))

/** Uploads an image to staff message `messageId` (send the message first, then upload). */
export const attachSupportImage = async (code: string | number, messageId: string, file: File) => {
  const body = new FormData()
  body.append('file', file)
  return AdminSupportRequest.parse(
    await adminFetch(`${requests}/${code}/messages/${messageId}/attachments`, { method: 'POST', body }),
  )
}

// Return windows (days to request a return, per product type)

export const listReturnWindows = async () => ReturnWindowList.parse(await adminFetch('/api/admin/return-windows')).items

/** `days: null` turns returns off for that product type. */
export const saveReturnWindows = async (items: Pick<ReturnWindowItem, 'productType' | 'days'>[]) =>
  ReturnWindowList.parse(await adminFetch('/api/admin/return-windows', { method: 'PUT', body: { items } })).items
