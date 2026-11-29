/**
 * Catalog data for customer pages: `useAsyncData` over `catalogApi`, rendered on the server. Keys are the ones the
 * pages used before the layer split, so SSR payloads and caching stay the same.
 */
function useCatalogApi() {
  const { apiBase } = useRuntimeConfig()
  // Plain function type: `$fetch`'s route typing goes too deep with built paths (TypeScript recursion limit).
  const request = $fetch as unknown as (url: string, options: Record<string, unknown>) => Promise<unknown>
  return catalogApi((path, options) => request(path, { ...options, baseURL: apiBase }))
}

/** Keyed by slug: switching variants only changes `?sku=` without reloading the product. */
export function useProduct(slug: string) {
  const api = useCatalogApi()
  return useAsyncData(`product-${slug}`, () => api.product(slug))
}

export function useCategory(slug: string) {
  const api = useCatalogApi()
  return useAsyncData(`category-${slug}`, () => api.category(slug))
}

export function useBrand(slug: string) {
  const api = useCatalogApi()
  return useAsyncData(`brand-${slug}`, () => api.brand(slug))
}

/** Every visible brand; `key` keeps the home page and the brands page apart, as before. */
export function useBrands(key = 'brands') {
  const api = useCatalogApi()
  return useAsyncData(key, () => api.brands())
}

/** Newest products for the home page; the facets also give per-type counts. */
export function useNewestProducts() {
  const api = useCatalogApi()
  return useAsyncData('home-latest', () => api.search({ sort: 'newest' }))
}

/** A search result that follows reactive filters and page; the key changes with them. */
export function useProductSearch(key: () => string, query: () => Record<string, unknown>) {
  const api = useCatalogApi()
  return useAsyncData(key, () => api.search(query()))
}

/** Category roots with children, for the site menu in the layout. */
export function useSiteMenu() {
  const api = useCatalogApi()
  return useAsyncData('site-menu', () => api.menu())
}
