import { CheckoutResult, PreorderQuote, type PreorderQuoteRequest, type PreorderRequest } from '@ecommerce/shared'

/** A fetch as the customer session and `$fetch` provide it (browser calls, relative `/api/...`). */
export type PreorderFetch = (
  path: string,
  options?: { method?: 'POST'; body?: Record<string, unknown> },
) => Promise<unknown>

/** Pre-order checkout calls (ADR 0012); the quote is public, placing sends the token when signed in. */
export function preorderApi(fetches: { guest: PreorderFetch; optionalAuth: PreorderFetch }) {
  return {
    quote: async (body: PreorderQuoteRequest) =>
      PreorderQuote.parse(await fetches.guest('/api/preorders/quote', { method: 'POST', body })),
    place: async (body: PreorderRequest) =>
      CheckoutResult.parse(await fetches.optionalAuth('/api/preorders', { method: 'POST', body })),
  }
}
