import { STOCK_VIEW_PERMISSIONS } from '@ecommerce/shared'
import type { RouteRecordRaw } from 'vue-router'

const meta = { permission: STOCK_VIEW_PERMISSIONS }

export const stockRoutes: RouteRecordRaw[] = [
  { path: '/admin/stock', component: () => import('./pages/StockPage.vue'), meta },
  { path: '/admin/stock/movements', component: () => import('./pages/StockMovementsPage.vue'), meta },
  { path: '/admin/stock/receipts', component: () => import('./pages/StockReceiptsPage.vue'), meta },
  { path: '/admin/stock/receipts/:id', component: () => import('./pages/StockReceiptDetailPage.vue'), meta },
]
