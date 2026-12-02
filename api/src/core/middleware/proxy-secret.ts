import { timingSafeEqual } from 'node:crypto'
import type { RequestHandler } from 'express'

export const PROXY_SECRET_HEADER = 'x-proxy-secret'

/**
 * Trusts `X-Forwarded-For` only from the web proxy (the Cloudflare Worker, ADR 0021), which sends `PROXY_SECRET`.
 * Anyone calling the API host directly could otherwise write their own IP into the header and dodge per-IP rate
 * limits; their header is dropped, so `req.ip` falls back to the connection. The secret never reaches the routes.
 */
export function forwardedForOnlyFromProxy(secret: string): RequestHandler {
  const expected = Buffer.from(secret)
  return (req, _res, next) => {
    const sent = req.headers[PROXY_SECRET_HEADER]
    const given = typeof sent === 'string' ? Buffer.from(sent) : undefined
    const fromProxy = given !== undefined && given.length === expected.length && timingSafeEqual(given, expected)
    delete req.headers[PROXY_SECRET_HEADER]
    if (!fromProxy) delete req.headers['x-forwarded-for']
    next()
  }
}
