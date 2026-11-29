import type { RouteRecordRaw } from 'vue-router'

/** The tabs share the parent's period form; children inherit `meta.permission` (route meta is merged). */
export const reportRoutes: RouteRecordRaw[] = [
  {
    path: '/admin/reports',
    component: () => import('./pages/ReportsPage.vue'),
    meta: { permission: 'report.view' },
    children: [
      // Default tab; keeps the selected period in the query string.
      { path: '', redirect: (to) => ({ path: '/admin/reports/revenue', query: to.query }) },
      { path: 'revenue', component: () => import('./pages/RevenueReportPage.vue') },
      { path: 'collections', component: () => import('./pages/CollectionsReportPage.vue') },
      { path: 'stock', component: () => import('./pages/StockReportPage.vue') },
      { path: 'vouchers', component: () => import('./pages/VoucherReportPage.vue') },
      { path: 'cancellations', component: () => import('./pages/CancellationsReportPage.vue') },
      { path: 'returns', component: () => import('./pages/ReturnsReportPage.vue') },
    ],
  },
]
