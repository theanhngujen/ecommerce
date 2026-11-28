import type { ProductStatus } from '@ecommerce/shared'

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Nháp',
  published: 'Đã xuất bản',
  archived: 'Lưu trữ',
}
