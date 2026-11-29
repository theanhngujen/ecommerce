/** Account calls bound to `$fetch` (with `apiBase`, so it also works during server render) and the customer session. */
export function useAccountApi() {
  const { apiBase } = useRuntimeConfig()
  const request = browserFetch()
  const session = useCustomerSession()
  return accountApi({
    guest: (path, options) => request(path, { ...options, baseURL: apiBase }),
    account: session.accountFetch,
  })
}

/** Verifies the email link during server render; the link only needs opening once. */
export function useEmailVerification(token: string) {
  const api = useAccountApi()
  return useAsyncData('verify-email', async () => {
    if (!token) throw new Error('Thiếu token')
    await api.verifyEmail(token)
    return true
  })
}
