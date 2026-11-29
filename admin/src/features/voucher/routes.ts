import type { RouteRecordRaw } from 'vue-router'

const VIEW_OR_MANAGE = ['order.view', 'voucher.manage'] as const

export const voucherRoutes: RouteRecordRaw[] = [
  {
    path: '/admin/vouchers',
    component: () => import('./pages/VouchersPage.vue'),
    meta: { permission: VIEW_OR_MANAGE },
  },
  {
    path: '/admin/vouchers/new',
    component: () => import('./pages/VoucherNewPage.vue'),
    meta: { permission: 'voucher.manage' },
  },
  {
    path: '/admin/vouchers/:id',
    component: () => import('./pages/VoucherDetailPage.vue'),
    meta: { permission: VIEW_OR_MANAGE },
  },
]
