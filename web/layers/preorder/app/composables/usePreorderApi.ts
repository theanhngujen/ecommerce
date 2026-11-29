/** Pre-order calls bound to the browser: public `$fetch` and the customer session. */
export function usePreorderApi() {
  const session = useCustomerSession()
  return preorderApi({ guest: browserFetch(), optionalAuth: session.optionalAuthFetch })
}
