import type { RouteRecordRaw } from 'vue-router'

export const paymentRoutes: RouteRecordRaw[] = [
  {
    path: '/admin/reconciliation',
    component: () => import('./pages/ReconciliationPage.vue'),
    meta: { permission: 'order.view' },
  },
]
