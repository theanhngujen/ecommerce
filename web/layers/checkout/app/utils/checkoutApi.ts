import {
  CheckoutQuote,
  CheckoutResult,
  LastShippingAddress,
  type CheckoutQuoteRequest,
  type CheckoutRequest,
} from '@ecommerce/shared'

/** A fetch as the customer session and `$fetch` provide it (browser calls, relative `/api/...`). */
export type CheckoutFetch = (
  path: string,
  options?: { method?: 'POST'; body?: Record<string, unknown>; query?: Record<string, unknown> },
) => Promise<unknown>

/**
 * Checkout calls; every response is parsed with the shared schema. Each call takes the fetch it needs: quotes are
 * public, placing an order sends the token when signed in, the last address needs an account.
 */
export function checkoutApi(fetches: { guest: CheckoutFetch; optionalAuth: CheckoutFetch; account: CheckoutFetch }) {
  return {
    quote: async (body: CheckoutQuoteRequest) =>
      CheckoutQuote.parse(await fetches.guest('/api/checkout/quote', { method: 'POST', body })),
    /** Places the order and returns the gateway URL and the lookup token. */
    place: async (body: CheckoutRequest) =>
      CheckoutResult.parse(await fetches.optionalAuth('/api/checkout', { method: 'POST', body })),
    lastShippingAddress: async () =>
      LastShippingAddress.parse(await fetches.account('/api/account/shipping-address')).address,
  }
}
