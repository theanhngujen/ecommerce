import { ChatConversationView, ChatHandoffResponse, ChatStatus, ChatTurnResponse } from '@ecommerce/shared'

/** A fetch as the customer session and `$fetch` provide it (browser calls, relative `/api/...`). */
export type ChatFetch = (
  path: string,
  options?: { method?: 'POST'; body?: Record<string, unknown> },
) => Promise<unknown>

/** Chat widget calls (spec M8); handoff sends the session token when signed in, the rest is public. */
export function chatApi(fetches: { guest: ChatFetch; optionalAuth: ChatFetch }) {
  return {
    status: async () => ChatStatus.parse(await fetches.guest('/api/chat/status')),
    conversation: async (id: string) =>
      ChatConversationView.parse(await fetches.guest(`/api/chat/conversations/${id}`)),
    send: async (body: { content: string; conversationId?: string; viewingProductSlug?: string }) =>
      ChatTurnResponse.parse(await fetches.guest('/api/chat/messages', { method: 'POST', body })),
    /** Hands the conversation to staff as a support request; guests give a name and email. */
    handoff: async (body: { conversationId?: string; message: string; name?: string; email?: string }) =>
      ChatHandoffResponse.parse(await fetches.optionalAuth('/api/chat/handoff', { method: 'POST', body })),
  }
}
