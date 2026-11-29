/**
 * Published content for customer pages: `useAsyncData` over `contentApi`, rendered on the server. Keys are the ones the
 * pages used before the layer split.
 */
function useContentApi() {
  const { apiBase } = useRuntimeConfig()
  const request = browserFetch()
  return contentApi((path) => request(path, { baseURL: apiBase }))
}

export function useContentPage(slug: string) {
  const api = useContentApi()
  return useAsyncData(`page-${slug}`, () => api.page(slug))
}

/** On an API error only the footer is missing; the page still shows. */
export function useSiteFooter() {
  const api = useContentApi()
  return useAsyncData('site-footer', () => api.footer())
}
