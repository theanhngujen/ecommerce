import type { RouteRecordRaw } from 'vue-router'

export const checkoutRoutes: RouteRecordRaw[] = [
  {
    path: '/admin/shipping-fees',
    component: () => import('./pages/ShippingFeesPage.vue'),
    meta: { permission: 'price.edit' },
  },
]
