import type { RouteRecordRaw } from 'vue-router'

export const accountRoutes: RouteRecordRaw[] = [
  { path: '/admin/login', component: () => import('./pages/LoginPage.vue'), meta: { public: true, layout: false } },
  { path: '/admin/staff', component: () => import('./pages/StaffPage.vue'), meta: { permission: 'staff.manage' } },
  { path: '/admin/audit', component: () => import('./pages/AuditPage.vue'), meta: { permission: 'audit.view' } },
]
