import type { RouteRecordRaw } from 'vue-router'

export const orderRoutes: RouteRecordRaw[] = [
  { path: '/admin/orders', component: () => import('./pages/OrdersPage.vue'), meta: { permission: 'order.view' } },
  {
    path: '/admin/orders/:code',
    component: () => import('./pages/OrderDetailPage.vue'),
    meta: { permission: 'order.view' },
  },
]
