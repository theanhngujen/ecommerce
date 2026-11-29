/** Chat calls bound to the browser: public `$fetch` and the customer session (handoff). */
export function useChatApi() {
  const session = useCustomerSession()
  return chatApi({ guest: browserFetch(), optionalAuth: session.optionalAuthFetch })
}
