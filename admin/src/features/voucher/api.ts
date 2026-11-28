import { Voucher, VoucherOrderPage, VoucherPage, type VoucherCreate, type VoucherQuery } from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Voucher calls to /api/admin/vouchers/... (spec M5); every response is parsed with the shared schema.

const vouchers = '/api/admin/vouchers'

export const listVouchers = async (query: {
  status: VoucherQuery['status']
  page: number
  pageSize: number
  q?: string
}) => VoucherPage.parse(await adminFetch(vouchers, { query }))

export const getVoucher = async (id: string) => Voucher.parse(await adminFetch(`${vouchers}/${id}`))

/** Orders that used the voucher. */
export const listVoucherOrders = async (id: string, query: { page: number; pageSize: number }) =>
  VoucherOrderPage.parse(await adminFetch(`${vouchers}/${id}/orders`, { query }))

/** The form sends what it has; the API validates (`VoucherCreate`, `VoucherUpdate`) and returns field errors. */
export const createVoucher = async (body: Partial<VoucherCreate>) =>
  Voucher.parse(await adminFetch(vouchers, { method: 'POST', body }))

export const updateVoucher = async (id: string, body: Partial<VoucherCreate>) =>
  Voucher.parse(await adminFetch(`${vouchers}/${id}`, { method: 'PATCH', body }))

export const disableVoucher = async (id: string) =>
  Voucher.parse(await adminFetch(`${vouchers}/${id}/disable`, { method: 'POST' }))
