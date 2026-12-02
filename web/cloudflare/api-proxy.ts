// Cloudflare Workers only (registered in nuxt.config.ts): proxies /api to the API (NUXT_API_BASE), keeping web and API
// same-origin like Caddy and Netlify do. X-Forwarded-For is replaced with the client IP from CF-Connecting-IP, which
// Cloudflare sets and clients cannot forge: forwarding the client's own header let anyone pick their IP for rate limits.
// The proxy secret tells the API this header comes from here, not from someone calling the API host directly.
import { defineEventHandler, getRequestHeader, getRequestURL, proxyRequest } from 'h3'
import { useRuntimeConfig } from '#imports'

export default defineEventHandler((event) => {
  const { apiBase, proxySecret } = useRuntimeConfig(event)
  const { pathname, search } = getRequestURL(event)
  const clientIp = getRequestHeader(event, 'cf-connecting-ip')
  const headers: Record<string, string> = {}
  if (clientIp) headers['x-forwarded-for'] = clientIp
  // Always set, so a client cannot pass its own guess through.
  headers['x-proxy-secret'] = proxySecret
  return proxyRequest(event, `${apiBase}${pathname}${search}`, { headers })
})
