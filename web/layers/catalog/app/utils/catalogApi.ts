import {
  CategoryTree,
  ProductSearchResult,
  PublicBrand,
  PublicBrandList,
  PublicCategory,
  PublicProduct,
} from '@ecommerce/shared'

/** A fetch that already knows the API base URL (SSR goes straight to the API). */
export type CatalogFetch = (path: string, options?: { query?: Record<string, unknown> }) => Promise<unknown>

/**
 * Catalog reads for customer pages; every response is parsed with the shared schema. Pure functions over `fetch`, so
 * they can be tested without Nuxt; pages use the `use…` composables in this layer, which wrap them in `useAsyncData`.
 */
export function catalogApi(fetch: CatalogFetch) {
  const slugPath = (base: string, slug: string) => `${base}/${encodeURIComponent(slug)}`
  return {
    product: async (slug: string) => PublicProduct.parse(await fetch(slugPath('/api/products', slug))),
    category: async (slug: string) => PublicCategory.parse(await fetch(slugPath('/api/categories', slug))),
    brand: async (slug: string) => PublicBrand.parse(await fetch(slugPath('/api/brands', slug))),
    brands: async () => PublicBrandList.parse(await fetch('/api/brands')).items,
    /** Product search with filters, a category or brand page, and paging; also the home page's newest products. */
    search: async (query: Record<string, unknown>) =>
      ProductSearchResult.parse(await fetch('/api/products', { query })),
    /** Category roots that have children, for the site menu. */
    menu: async () => CategoryTree.parse(await fetch('/api/categories')).items.filter((root) => root.children.length),
  }
}
