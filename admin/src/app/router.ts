import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { accountRoutes } from '@/features/account/index.ts'
import { catalogRoutes } from '@/features/catalog/index.ts'
import { chatbotRoutes } from '@/features/chatbot/index.ts'
import { checkoutRoutes } from '@/features/checkout/index.ts'
import { contentRoutes } from '@/features/content/index.ts'
import { orderRoutes } from '@/features/order/index.ts'
import { paymentRoutes } from '@/features/payment/index.ts'
import { preorderRoutes } from '@/features/preorder/index.ts'
import { reportRoutes } from '@/features/report/index.ts'
import { stockRoutes } from '@/features/stock/index.ts'
import { supportRoutes } from '@/features/support/index.ts'
import { voucherRoutes } from '@/features/voucher/index.ts'
import { onSignedOut, useAdminSession } from '@/shared/useAdminSession.ts'
import { createAdminGuard } from './guard.ts'

// Paths keep the `/admin` prefix (history base `/`), so links and ADMIN_PAGE_PERMISSIONS stay as they were in Nuxt.
const routes: RouteRecordRaw[] = [
  { path: '/admin', component: () => import('./home/HomePage.vue') },
  ...accountRoutes,
  ...catalogRoutes,
  ...stockRoutes,
  ...preorderRoutes,
  ...orderRoutes,
  ...paymentRoutes,
  ...voucherRoutes,
  ...checkoutRoutes,
  ...supportRoutes,
  ...contentRoutes,
  ...reportRoutes,
  ...chatbotRoutes,
  { path: '/admin/:pathMatch(.*)*', component: () => import('./NotFoundPage.vue') },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  // Like Nuxt: back/forward restores the position, any other navigation starts at the top.
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})

// `/admin/` (the static entry) and `/admin/orders/` become their slash-less paths, which the menu matches exactly.
router.beforeEach((to) =>
  to.path.length > 1 && to.path.endsWith('/') ? { ...to, path: to.path.replace(/\/+$/, ''), replace: true } : true,
)
router.beforeEach(createAdminGuard(useAdminSession()))
onSignedOut(() => router.push('/admin/login'))
