import type { RouteLocationNormalizedLoaded } from 'vue-router'

/**
 * Key of the page shown at nesting `depth`, like NuxtPage: the matched route's path with its params filled in, query
 * excluded. A param change (`/admin/products/1` -> `/2`) remounts the page; switching child tabs
 * (`/admin/reports/revenue` -> `/stock`) keeps the parent page mounted.
 */
export function pageKey(route: Pick<RouteLocationNormalizedLoaded, 'matched' | 'params' | 'path'>, depth: number) {
  const record = route.matched[depth]
  if (!record) return route.path
  return record.path.replace(/:(\w+)(\([^)]*\))?[*+?]?/g, (_, name: string) => {
    const value = route.params[name]
    return Array.isArray(value) ? value.join('/') : (value ?? '')
  })
}
