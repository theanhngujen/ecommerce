/** A fetch as `$fetch` provides it (browser calls, relative `/api/...`). */
export type PaymentFetch = (
  path: string,
  options?: { method?: 'POST'; body?: Record<string, unknown> },
) => Promise<unknown>

/** Payment calls from customer pages: the gateway return and the local payment simulator. */
export function paymentApi(fetch: PaymentFetch) {
  return {
    /** Forwards VNPAY's signed return (`vnp_*`) for the API to verify and record (ADR 0010). */
    forwardVnpayReturn: (signed: Record<string, unknown>) =>
      fetch('/api/payments/vnpay/return', { method: 'POST', body: signed }),
    /** Exists only when the server runs the simulator; recorded like a webhook, source `simulator`. */
    simulatePaid: (body: { orderCode: number; amount: number | null; gatewayReference?: string }) =>
      fetch('/api/payments/simulator/paid', { method: 'POST', body }),
    /** The same function as the expiry job, without waiting 15 minutes. */
    simulateExpired: (orderCode: number) =>
      fetch('/api/payments/simulator/expired', { method: 'POST', body: { orderCode } }),
  }
}
