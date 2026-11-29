import type { RouteRecordRaw } from 'vue-router'

const VIEW_OR_MANAGE = ['order.view', 'preorder.manage'] as const

export const preorderRoutes: RouteRecordRaw[] = [
  {
    path: '/admin/preorders',
    component: () => import('./pages/PreordersPage.vue'),
    meta: { permission: VIEW_OR_MANAGE },
  },
  {
    path: '/admin/preorders/new',
    component: () => import('./pages/PreorderNewPage.vue'),
    meta: { permission: 'preorder.manage' },
  },
  {
    path: '/admin/preorders/attention',
    component: () => import('./pages/PreorderAttentionPage.vue'),
    meta: { permission: 'order.view' },
  },
  {
    path: '/admin/preorders/:id',
    component: () => import('./pages/PreorderDetailPage.vue'),
    meta: { permission: VIEW_OR_MANAGE },
  },
]
