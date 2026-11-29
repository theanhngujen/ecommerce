import { describe, expect, it } from 'vitest'
import { checkoutApi } from '../layers/checkout/app/utils/checkoutApi.ts'
import { orderApi } from '../layers/order/app/utils/orderApi.ts'
import { paymentApi } from '../layers/payment/app/utils/paymentApi.ts'
import { preorderApi } from '../layers/preorder/app/utils/preorderApi.ts'

type Call = { via: string; path: string; options?: Record<string, unknown> }

/** Fetches that record which one was used, answering every call with `body`. */
function recorder(body: unknown) {
  const calls: Call[] = []
  const make = (via: string) => async (path: string, options?: Record<string, unknown>) => {
    calls.push({ via, path, options })
    return body
  }
  return { calls, guest: make('guest'), optionalAuth: make('optionalAuth'), account: make('account') }
}

const RESULT = { code: 1001, token: 't', checkoutUrl: 'https://pay', reservedUntil: '2026-11-29T10:00:00.000Z' }
const REMAINDER = { checkoutUrl: 'https://pay', expiresAt: '2026-11-29T10:00:00.000Z', token: null }

describe('checkoutApi', () => {
  it('places the order with the optional-auth fetch, so a signed-in customer owns it', async () => {
    const f = recorder(RESULT)
    const result = await checkoutApi(f).place({ lines: [] } as never)
    expect(result.token).toBe('t')
    expect(f.calls).toEqual([
      { via: 'optionalAuth', path: '/api/checkout', options: { method: 'POST', body: { lines: [] } } },
    ])
  })

  it('reads the last address from the account and returns it unwrapped', async () => {
    const f = recorder({ address: null })
    expect(await checkoutApi(f).lastShippingAddress()).toBeNull()
    expect(f.calls[0]).toMatchObject({ via: 'account', path: '/api/account/shipping-address' })
  })
})

describe('orderApi', () => {
  it('opens an order by token, asking the gateway first on the result page', async () => {
    const f = recorder({})
    const api = orderApi(f)
    await api.byToken.get('1001', 'abc').catch(() => {})
    await api.byToken.get('1001', 'abc', true).catch(() => {})
    expect(f.calls.map((c) => [c.via, c.path, c.options?.query])).toEqual([
      ['guest', '/api/orders/1001', { token: 'abc' }],
      ['guest', '/api/orders/1001', { token: 'abc', refresh: '1' }],
    ])
  })

  it('cancels and pays the remainder with the token in the query', async () => {
    const f = recorder(REMAINDER)
    const api = orderApi(f)
    await api.byToken.cancel(1001, 'abc').catch(() => {})
    await api.byToken.payRemainder(1001, 'abc')
    expect(f.calls.map((c) => [c.path, c.options])).toEqual([
      ['/api/orders/1001/cancel', { method: 'POST', query: { token: 'abc' } }],
      ['/api/orders/1001/pay-remainder', { method: 'POST', query: { token: 'abc' } }],
    ])
  })

  it('uses the account fetch for the customer’s own orders and encodes the code', async () => {
    const f = recorder(REMAINDER)
    const api = orderApi(f)
    await api.account.cancel('10 01')
    await api.account.payRemainder(1001)
    expect(f.calls.map((c) => [c.via, c.path])).toEqual([
      ['account', '/api/account/orders/10%2001/cancel'],
      ['account', '/api/account/orders/1001/pay-remainder'],
    ])
  })
})

describe('paymentApi and preorderApi', () => {
  it('forwards the gateway return and simulator calls as POST bodies', async () => {
    const f = recorder(null)
    const api = paymentApi(f.guest)
    await api.forwardVnpayReturn({ vnp_SecureHash: 'x' })
    await api.simulateExpired(1001)
    expect(f.calls.map((c) => [c.path, c.options?.body])).toEqual([
      ['/api/payments/vnpay/return', { vnp_SecureHash: 'x' }],
      ['/api/payments/simulator/expired', { orderCode: 1001 }],
    ])
  })

  it('quotes publicly and places with the optional-auth fetch', async () => {
    const f = recorder(RESULT)
    const api = preorderApi(f)
    await api.quote({} as never).catch(() => {})
    await api.place({} as never)
    expect(f.calls.map((c) => [c.via, c.path])).toEqual([
      ['guest', '/api/preorders/quote'],
      ['optionalAuth', '/api/preorders'],
    ])
  })
})
