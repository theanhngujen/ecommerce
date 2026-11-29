import { describe, expect, it } from 'vitest'
import { catalogApi, type CatalogFetch } from '../layers/catalog/app/utils/catalogApi.ts'

/** Records calls and answers from a path → body table. */
function fakeFetch(bodies: Record<string, unknown>) {
  const calls: { path: string; query?: Record<string, unknown> }[] = []
  const fetch: CatalogFetch = async (path, options) => {
    calls.push({ path, query: options?.query })
    if (!(path in bodies)) throw Object.assign(new Error('not found'), { statusCode: 404 })
    return bodies[path]
  }
  return { fetch, calls }
}

describe('catalogApi', () => {
  it('encodes slugs in the path', async () => {
    const { fetch, calls } = fakeFetch({})
    await catalogApi(fetch)
      .brand('a b/c')
      .catch(() => {})
    expect(calls[0]?.path).toBe('/api/brands/a%20b%2Fc')
  })

  it('passes search filters as the query', async () => {
    const { fetch, calls } = fakeFetch({ '/api/products': { items: [], total: 0, page: 1, pageSize: 24, facets: [] } })
    await catalogApi(fetch)
      .search({ q: 'giày', category: 'sneaker', page: 2 })
      .catch(() => {})
    expect(calls[0]).toEqual({ path: '/api/products', query: { q: 'giày', category: 'sneaker', page: 2 } })
  })

  it('keeps only product types that have categories, for the menu', async () => {
    const { fetch } = fakeFetch({
      '/api/categories': {
        items: [
          { productType: 'footwear', children: [{ slug: 'sneaker', name: 'Sneaker', children: [] }] },
          { productType: 'fragrance', children: [] },
        ],
      },
    })
    const menu = await catalogApi(fetch).menu()
    expect(menu.map((root) => root.productType)).toEqual(['footwear'])
  })

  it('rejects a body that does not match the schema', async () => {
    const { fetch } = fakeFetch({ '/api/brands': { nope: true } })
    await expect(catalogApi(fetch).brands()).rejects.toThrow()
  })
})
