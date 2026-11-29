import type { RouteRecordRaw } from 'vue-router'

const meta = { permission: 'chatbot.manage' } as const

export const chatbotRoutes: RouteRecordRaw[] = [
  { path: '/admin/chatbot', component: () => import('./pages/ChatbotPage.vue'), meta },
  { path: '/admin/chatbot/report', component: () => import('./pages/ChatbotReportPage.vue'), meta },
  { path: '/admin/chatbot/conversations', component: () => import('./pages/ConversationsPage.vue'), meta },
  { path: '/admin/chatbot/conversations/:id', component: () => import('./pages/ConversationDetailPage.vue'), meta },
]
