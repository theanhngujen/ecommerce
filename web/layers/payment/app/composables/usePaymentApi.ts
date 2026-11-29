/** Payment calls bound to the browser's `$fetch`. */
export function usePaymentApi() {
  return paymentApi(browserFetch())
}
