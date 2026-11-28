import type { RouteRecordRaw } from 'vue-router'

const HANDLE_OR_VIEW = ['support.handle', 'order.view'] as const

export const supportRoutes: RouteRecordRaw[] = [
  {
    path: '/admin/support',
    component: () => import('./pages/SupportRequestsPage.vue'),
    meta: { permission: HANDLE_OR_VIEW },
  },
  {
    path: '/admin/support/new',
    component: () => import('./pages/SupportNewPage.vue'),
    meta: { permission: 'support.handle' },
  },
  {
    path: '/admin/support/:code',
    component: () => import('./pages/SupportDetailPage.vue'),
    meta: { permission: HANDLE_OR_VIEW },
  },
  {
    path: '/admin/return-windows',
    component: () => import('./pages/ReturnWindowsPage.vue'),
    meta: { permission: 'content.edit' },
  },
]
