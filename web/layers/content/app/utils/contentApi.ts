import { LegalInfo, PublishedPage, PublishedPageList } from '@ecommerce/shared'

/** A fetch that already knows the API base URL (SSR goes straight to the API). */
export type ContentFetch = (path: string) => Promise<unknown>

/** Published content for customer pages; every response is parsed with the shared schema. */
export function contentApi(fetch: ContentFetch) {
  return {
    page: async (slug: string) => PublishedPage.parse(await fetch(`/api/pages/${encodeURIComponent(slug)}`)),
    /** Legal info and the list of published pages, for the footer on every page. */
    footer: async () => {
      const [legal, pages] = await Promise.all([fetch('/api/legal-info'), fetch('/api/pages')])
      return { legal: LegalInfo.parse(legal), pages: PublishedPageList.parse(pages).items }
    },
  }
}
