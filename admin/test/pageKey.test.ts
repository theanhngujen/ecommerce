import { describe, expect, it } from 'vitest'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { pageKey } from '@/shared/pageKey.ts'

type KeyRoute = Pick<RouteLocationNormalizedLoaded, 'matched' | 'params' | 'path'>
const route = (paths: string[], params: Record<string, string>, path: string) =>
  ({ matched: paths.map((p) => ({ path: p })), params, path }) as unknown as KeyRoute

describe('pageKey', () => {
  it('fills params, so another id remounts the page', () => {
    expect(pageKey(route(['/admin/products/:id'], { id: '1' }, '/admin/products/1'), 0)).toBe('/admin/products/1')
    expect(pageKey(route(['/admin/products/:id'], { id: '2' }, '/admin/products/2'), 0)).toBe('/admin/products/2')
  })

  it('keeps the parent key while child tabs change', () => {
    const revenue = route(['/admin/reports', '/admin/reports/revenue'], {}, '/admin/reports/revenue')
    const stock = route(['/admin/reports', '/admin/reports/stock'], {}, '/admin/reports/stock')
    expect(pageKey(revenue, 0)).toBe(pageKey(stock, 0))
    expect(pageKey(revenue, 1)).not.toBe(pageKey(stock, 1))
  })

  it('joins repeated params and falls back to the path', () => {
    expect(pageKey(route(['/admin/:pathMatch(.*)*'], { pathMatch: 'a/b' } as never, '/admin/a/b'), 0)).toBe(
      '/admin/a/b',
    )
    expect(pageKey(route([], {}, '/admin/x'), 0)).toBe('/admin/x')
  })
})
