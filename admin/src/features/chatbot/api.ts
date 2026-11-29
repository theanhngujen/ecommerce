import {
  AdminChatConversation,
  AdminChatConversationPage,
  ChatbotModelStatus,
  ChatbotReport,
  ChatbotSettings,
} from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Chatbot calls (spec M8): settings, model status, conversations, report.

export const getChatbotSettings = async () => ChatbotSettings.parse(await adminFetch('/api/admin/chatbot/settings'))

export const saveChatbotSettings = async (body: ChatbotSettings) =>
  ChatbotSettings.parse(await adminFetch('/api/admin/chatbot/settings', { method: 'PUT', body }))

/** Whether each model in the fallback chain is reachable now. */
export const getChatbotStatus = async () => ChatbotModelStatus.parse(await adminFetch('/api/admin/chatbot/status'))

/** Filters as the page builds them: empty filters are `undefined` and left out of the URL. */
export const listConversations = async (query: Record<string, string | number | undefined>) =>
  AdminChatConversationPage.parse(await adminFetch('/api/admin/chatbot/conversations', { query }))

export const getConversation = async (id: string) =>
  AdminChatConversation.parse(await adminFetch(`/api/admin/chatbot/conversations/${id}`))

export const getChatbotReport = async (query: Record<string, string | number | undefined>) =>
  ChatbotReport.parse(await adminFetch('/api/admin/reports/chatbot', { query }))
