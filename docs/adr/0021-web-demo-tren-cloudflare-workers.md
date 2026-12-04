# The demo web runs on Cloudflare Workers instead of Netlify

Replaces the web part of ADR 0011. Since 2026-12-02 the Nuxt web, the admin SPA (ADR 0019) and the `/api` proxy run on one Cloudflare Worker on the Free plan, named `shop`, at `https://shop.ateliere.workers.dev`. Everything else stays: the API on Render, Postgres on Neon, images on R2.

Why Netlify was dropped:

- Netlify Free ran out of credits on 2026-11-23 and stopped production deploys, so web fixes (PR #17, the admin SPA of PR #33) could not go live.
- The user already had a Cloudflare account for R2.
- The user has no domain yet, so the `workers.dev` subdomain is used.

## How it runs

- **Build:** `node scripts/build-web-cloudflare.ts` builds Nuxt with `NITRO_PRESET=cloudflare_module`, then copies `admin/dist` into `web/.output/public/admin`. `pnpm deploy:web` runs `wrangler deploy` right after the build, with configuration read from `web/wrangler.jsonc`.
- **`/api` proxy:** `web/cloudflare/api-proxy.ts` forwards requests to `NUXT_API_BASE`. The web and the API still share one origin as they do behind Caddy, so the refresh cookie (host-only, `SameSite=Strict`) works without CORS.
- **Customer IP:** the proxy **overwrites** `X-Forwarded-For` with `CF-Connecting-IP`. Cloudflare sets that header, so customers cannot fake it.
- **Admin:** static files under `/admin` are served directly by Workers assets. For paths with no file (SPA routes), `web/cloudflare/admin-fallback.ts` returns `/admin/`, with `no-store` and `noindex`. Missing files under `/admin/assets/` return 404.
- **Cloudflare only:** both handlers are registered only in the Cloudflare build. Local runs still use Caddy as before.

## Trial 2026-12-01

First tried with `wrangler dev` locally, then deployed for real alongside Netlify. Measured with curl, `wrangler tail` and read-only queries against Neon. The user tried it in a browser: customer and admin sign-in, page reloads, placing an order.

| Check                                                           | Result                                                                                              |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| SSR of home, product, category, search, sign-in pages, sitemap  | 200, 0.2–1 seconds while the API is awake                                                           |
| Admin `/admin/`, `/admin/login`, `/admin/orders/...`            | 200, `no-store`                                                                                     |
| `/api` proxy, GET and POST with a body, `x-client` header       | Works; a sign-in error correctly returns 401                                                        |
| CPU per request                                                 | Warm: 11–44 ms. Fresh isolate: up to 190 ms. From cache: 2 ms. 34/34 requests `ok`                  |
| Bundle                                                          | About 355 KB gzipped; the Free plan limit is 3 MB                                                   |

**A bug found during the trial.** The first version used `routeRules` with `proxy`. It passed on the `X-Forwarded-For` the customer sent, so when `203.0.113.7` was sent along, the API recorded that fake IP in the rate limit. Normal requests did not produce the customer's IP either. Checked by hashing `login:ip:customer:<ip>` and comparing with `rate_limit_bucket`. After overwriting the header, both normal requests and requests with a fake IP were counted against the tester's real IPv6 address.

## Considered Options

- **Keep Netlify:** wait for the next credit cycle, or pay.
- **Cloudflare Pages:** runs on the same Workers runtime. Cloudflare recommends Workers for new projects.
- **Workers Paid (5 USD/month):** up to 30 seconds of CPU per request. The user chose the Free plan.
- **Move the API to Workers too:** `pg-boss` would have to be rewritten with Cron Triggers/Queues. Too large a change.

## Consequences

- **CPU exceeds the Free plan.** The Free plan gives 10 ms of CPU per request, and SSR uses more. Cloudflare currently still lets it run, but if it tightens, customers see error 1102. If that error appears, move to the Paid plan; no code changes needed.
- **`TRUST_PROXY=5` still holds for traffic through the Worker.** The Worker writes only one IP into `X-Forwarded-For`, so the chain is shorter than 5 hops and Express takes the leftmost address, which is the IP the Worker just wrote. For traffic through the Worker, any value equal to or greater than the real hop count yields the right IP.
- **Key between the Worker and the API (2026-12-02):** previously, anyone calling `atelier-demo-api.onrender.com` directly had a proxy chain shorter than 5 hops, so they could fake an IP and bypass the per-IP rate limit. Now the Worker sends `X-Proxy-Secret` (Worker secret `NUXT_PROXY_SECRET`), and the API reads `X-Forwarded-For` only when the key matches (`PROXY_SECRET`, `api/src/core/middleware/proxy-secret.ts`). Without the key the header is dropped and `req.ip` is the connection address, so everyone calling directly shares one IP. The Worker's SSR requests carry no key but touch no route with a per-IP rate limit. Order of enabling: set the key on the Worker and deploy the web first, then set `PROXY_SECRET` on Render; done the other way round, every customer is counted under one IP.
- **Deploys:** run by hand with `pnpm deploy:web`. To deploy automatically on merge to `main`, connect the repo under the Worker's Builds section (`docs/deploy.md`).
- **Cache:** Nuxt's 60-second SWR cache lives only in each isolate's memory, so it is lost when the isolate is replaced.
- **Changing the domain:** only `NUXT_PUBLIC_SITE_URL` in `web/wrangler.jsonc` and `SITE_URL` on Render need changing.
