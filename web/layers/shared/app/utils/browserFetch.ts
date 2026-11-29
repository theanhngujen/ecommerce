/**
 * `$fetch` as a plain function, for the `…Api` helpers of each layer. Its route typing goes too deep with built paths
 * (TypeScript recursion limit). Browser calls use relative `/api/...` paths; SSR reads add `baseURL: apiBase`.
 */
export function browserFetch() {
  return $fetch as unknown as (path: string, options?: Record<string, unknown>) => Promise<unknown>
}
