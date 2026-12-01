// Cloudflare Workers only (registered in nuxt.config.ts): proxies /api to the API (NUXT_API_BASE), keeping web and API
// same-origin like Caddy and Netlify do. X-Forwarded-For is replaced with the client IP from CF-Connecting-IP, which
// Cloudflare sets and clients cannot forge: forwarding the client's own header let anyone pick their IP for rate limits.
import { defineEventHandler, getRequestHeader, getRequestURL, proxyRequest } from 'h3'
import { useRuntimeConfig } from '#imports'

export default defineEventHandler((event) => {
  const { pathname, search } = getRequestURL(event)
  const clientIp = getRequestHeader(event, 'cf-connecting-ip')
  return proxyRequest(event, `${useRuntimeConfig(event).apiBase}${pathname}${search}`, {
    headers: clientIp ? { 'x-forwarded-for': clientIp } : {},
  })
})
