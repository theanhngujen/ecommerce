/** Order calls bound to the browser: public `$fetch` (token links) and the customer session (account orders). */
export function useOrderApi() {
  const session = useCustomerSession()
  return orderApi({ guest: browserFetch(), account: session.accountFetch })
}
