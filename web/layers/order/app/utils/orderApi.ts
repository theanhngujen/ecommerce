import { AccountOrderPage, PayRemainderResult, PublicOrder } from '@ecommerce/shared'

/** A fetch as the customer session and `$fetch` provide it (browser calls, relative `/api/...`). */
export type OrderFetch = (
  path: string,
  options?: { method?: 'POST'; body?: Record<string, unknown>; query?: Record<string, unknown> },
) => Promise<unknown>

const orderPath = (base: string, code: string | number, action = '') =>
  `${base}/${encodeURIComponent(String(code))}${action && `/${action}`}`

/**
 * Order calls; every response is parsed with the shared schema. `byToken` opens an order with its lookup token (guest
 * link, result page); `account` reads the signed-in customer's own orders.
 */
export function orderApi(fetches: { guest: OrderFetch; account: OrderFetch }) {
  const guest = '/api/orders'
  const account = '/api/account/orders'
  return {
    byToken: {
      /** `refresh` asks the gateway first, in case its notice is late (result page). */
      get: async (code: string | number, token: string, refresh = false) =>
        PublicOrder.parse(
          await fetches.guest(orderPath(guest, code), { query: refresh ? { token, refresh: '1' } : { token } }),
        ),
      cancel: async (code: string | number, token: string) =>
        PublicOrder.parse(await fetches.guest(orderPath(guest, code, 'cancel'), { method: 'POST', query: { token } })),
      payRemainder: async (code: string | number, token: string) =>
        PayRemainderResult.parse(
          await fetches.guest(orderPath(guest, code, 'pay-remainder'), { method: 'POST', query: { token } }),
        ),
    },
    account: {
      list: async (page: number) => AccountOrderPage.parse(await fetches.account(account, { query: { page } })),
      get: async (code: string | number) => PublicOrder.parse(await fetches.account(orderPath(account, code))),
      cancel: (code: string | number) => fetches.account(orderPath(account, code, 'cancel'), { method: 'POST' }),
      /** Also issues a lookup token, so the result page can open the order on return. */
      payRemainder: async (code: string | number) =>
        PayRemainderResult.parse(await fetches.account(orderPath(account, code, 'pay-remainder'), { method: 'POST' })),
    },
  }
}
