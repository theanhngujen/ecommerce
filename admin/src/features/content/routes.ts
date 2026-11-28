import type { RouteRecordRaw } from 'vue-router'

const meta = { permission: 'content.edit' } as const

export const contentRoutes: RouteRecordRaw[] = [
  { path: '/admin/pages', component: () => import('./pages/ContentPagesPage.vue'), meta },
  { path: '/admin/pages/:id', component: () => import('./pages/ContentPageDetailPage.vue'), meta },
  { path: '/admin/legal-info', component: () => import('./pages/LegalInfoPage.vue'), meta },
]
