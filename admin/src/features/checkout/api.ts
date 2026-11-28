import { ShippingFeeConfig } from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Checkout settings: shipping fees (default, per province, free-shipping threshold).

export const getShippingFees = async () => ShippingFeeConfig.parse(await adminFetch('/api/admin/shipping-fees'))

/** Fees as typed: empty fields are `null`, and the API answers with field errors (`ShippingFeeConfigRequest`). */
export const saveShippingFees = async (body: {
  defaultFee: number | null
  freeShippingThreshold: number | null
  provinceFees: { provinceCode: string; fee: number | null }[]
}) => ShippingFeeConfig.parse(await adminFetch('/api/admin/shipping-fees', { method: 'PUT', body }))
