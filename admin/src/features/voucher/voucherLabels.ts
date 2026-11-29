import type { OrderKind, Voucher, VoucherStatus } from '@ecommerce/shared'
import { formatVnd } from '@ecommerce/web-kit'

export const VOUCHER_STATUS_LABELS: Record<VoucherStatus, string> = {
  upcoming: 'Sắp tới',
  active: 'Đang chạy',
  expired: 'Hết hạn',
  disabled: 'Đã tắt',
}

export const VOUCHER_STATUS_BADGES: Record<VoucherStatus, string> = {
  upcoming: 'badge-draft',
  active: 'badge-published',
  expired: 'badge-archived',
  disabled: 'badge-archived',
}

export const SALE_TYPE_LABELS: Record<OrderKind, string> = {
  standard: 'Hàng sẵn',
  preorder: 'Đặt trước',
}

/** Sale types a voucher applies to, e.g. `Hàng sẵn, Đặt trước`. */
export const saleTypesLabel = (types: readonly OrderKind[]) => types.map((t) => SALE_TYPE_LABELS[t]).join(', ')

/** One-line discount, e.g. `10%, tối đa 500.000 ₫` or `200.000 ₫`. */
export function voucherValueLabel(voucher: Pick<Voucher, 'kind' | 'amount' | 'percent' | 'maxDiscount'>) {
  return voucher.kind === 'fixed'
    ? formatVnd(voucher.amount ?? 0)
    : `${voucher.percent}%, tối đa ${formatVnd(voucher.maxDiscount ?? 0)}`
}
