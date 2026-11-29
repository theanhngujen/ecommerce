/** Checkout calls bound to the browser: public `$fetch` and the customer session. */
export function useCheckoutApi() {
  const session = useCustomerSession()
  return checkoutApi({
    guest: browserFetch(),
    optionalAuth: session.optionalAuthFetch,
    account: session.accountFetch,
  })
}
