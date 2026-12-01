// Cloudflare Workers only (registered in nuxt.config.ts): the admin SPA's client routes (/admin/login, /admin/orders…)
// get its entry page. Static files under /admin are answered by Workers assets before the Worker runs, so only paths
// without a file reach here. Plays the role of the /admin/* rewrites in web/netlify.toml.
import { createError, defineEventHandler, getRequestURL } from 'h3'

type Assets = { fetch: (input: URL) => Promise<Response> }

export default defineEventHandler(async (event) => {
  const url = getRequestURL(event)
  // A missing hashed file is a real 404, not the SPA.
  if (url.pathname.startsWith('/admin/assets/')) throw createError({ statusCode: 404 })
  const assets = (event.context.cloudflare as { env?: { ASSETS?: Assets } } | undefined)?.env?.ASSETS
  if (!assets) throw createError({ statusCode: 404 })
  const entry = await assets.fetch(new URL('/admin/', url))
  return new Response(entry.body, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  })
})
