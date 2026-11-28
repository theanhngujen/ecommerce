import type { RouteRecordRaw } from 'vue-router'

export const accountRoutes: RouteRecordRaw[] = [
  { path: '/admin/login', component: () => import('./pages/LoginPage.vue'), meta: { public: true, layout: false } },
]
