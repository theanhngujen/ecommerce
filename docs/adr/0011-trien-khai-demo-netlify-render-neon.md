# The demo runs on Netlify, Render, Neon and R2 instead of a VPS

> Since 2026-12-02 the web part has moved to Cloudflare Workers (ADR 0021). The API, database and image parts below still hold.

The user wants to put the project online through Netlify for learning and demos, with no domain yet (2026-11-12). Netlify only runs static sites and serverless functions, so the parts are split as follows:

- **Nuxt web** runs on Netlify.
- **Express API** runs as a container on Render's Free plan.
- **Postgres** on Neon's Free plan.
- **Images and documents** on Cloudflare R2.

Why the API cannot run on Netlify: it needs a continuously running process, because `pg-boss` cancels expired orders, sends email and uses LISTEN/NOTIFY.

Netlify proxies `/api/*` to Render with status 200, so the browser still sees the web and the API on one origin. That way the refresh cookie (host-only, `SameSite=Strict`) and relative `$fetch('/api/...')` calls work as they do behind Caddy: no CORS, no changes to the web code. The VPS plan running Docker Compose behind Caddy (spec M0–M1) remains the target for real sales.

## Considered Options

- **Keep the VPS:** fewest changes, but the user chose Netlify.
- **Put everything on Netlify:** would mean rewriting the API as Netlify Functions and replacing `pg-boss` with scheduled functions. Too large a change.
- **Call the API cross-origin, without the proxy:** needs CORS, `SameSite=None` cookies and changes to the web.

## Consequences

**Proxy and CDN**

- Netlify waits at most **26 seconds** for the API. Render Free sleeps after 15 minutes without traffic and takes about a minute to wake, so a service must ping `/healthz` every 10 minutes (the user chose cron-job.org).
- Netlify's CDN may cache responses that have an ETag. So by default the API returns `Cache-Control: no-store` for every `/api` route; a route that wants caching sets its own header.

**Customer IP**

- `req.ip` is the customer's IP and is used for rate limiting, audit and `vnp_IpAddr`. In front of the API there are five proxy hops counting the direct connection (two at Netlify, the Cloudflare layer Render puts in front, then Render's internal network), hence `TRUST_PROXY=5`. This number was measured from the IP in the audit, see Real-world trial results, and changes if Netlify or Render change their infrastructure. With the wrong hop count every customer shares one IP and the rate limit blocks the whole shop.

**Database**

- Use Neon's **direct** connection string, because LISTEN/NOTIFY does not work through the pooler (PgBouncer in transaction mode).
- Migrations run inside the container start command, because the Free plan has no pre-deploy command.

**Payments**

- The API image runs with `NODE_ENV=production`, and VNPAY sandbox keys in production need `PAYMENT_SIMULATOR=allow`. Since VNPAY keys are present, the payment simulator stays closed. The demo takes no real money.

**Security**

- The demo owner password in `scripts/demo-seed.ts` is not used for the deployment: the owner is created with `seed:owner` and a separate password.

**Free plan limits**

- Render may restart the service at any time; jobs interrupted mid-run are rerun by `pg-boss`.
- Neon has 100 CU-hours per month.
- Netlify Free has 300 credits, and it is unclear whether commercial use is allowed.
- For real sales, go back to the VPS plan or move to a paid plan.

## Real-world trial results

First deployed 2026-11-13/14 (web `atelierde.netlify.app`, API `atelier-demo-api.onrender.com`), checked with curl,
read-only queries against Neon and manual tries in the browser:

- **`/api/*` proxy and caching:** returns 200 through Netlify, about 0.5 seconds when the API is awake. `Cache-Control: no-store` is present, and
  `Cache-Status: "Netlify Edge"; fwd=miss`: the CDN keeps no response.
- **Signing in through the proxy:** `demo-seed` signed in and performed over 170 admin operations through the Netlify URL; the user signed in
  to the admin in a browser.
- **pg-boss on Neon direct:** the `expire-overdue-orders` job runs periodically (193 completions), `send-email` completes, and orders'
  `expire-order` jobs are scheduled.
- **R2 images:** `pub-….r2.dev` URLs return 200 `image/png`; product pages show images.
- **VNPAY sandbox:** the user paid with the NCB test card. The order moved to `processing` with a transaction of source `return`; the IPN is not registered,
  so there is no transaction of source `webhook`.
- **Customer IP: correct with `TRUST_PROXY=5`** (the audit recorded the user's Viettel IPv6 address, 2026-11-14). At first, with
  `TRUST_PROXY=2`, the audit recorded IPs `172.68.x.x` / `172.70.x.x`, which are Cloudflare's, not the user's. Render puts
  Cloudflare in front of its load balancer, so there are more than two proxy hops between the customer and the API, and `TRUST_PROXY=2` was not enough.
  Effect: the rate limit could lump many customers under one IP, and the audit and `vnp_IpAddr` would not hold the customer's IP. Render's request log
  showed `x-forwarded-for: <customer>, <Cloudflare 162.158.x>, <internal 10.24.x>` for requests calling Render directly. Trying
  `TRUST_PROXY=3`, the audit recorded `47.130.x.x` (AWS Singapore, i.e. Netlify); with `4` it recorded `100.64.x.x` (Netlify's
  internal network). The chain through Netlify is `<customer>, <100.64.x>, <47.130.x>, <Cloudflare>, <10.x>`, hence
  `TRUST_PROXY=5`. The hop count depends on both providers' infrastructure; if the audit shows strange IPs again, measure again. Express counts the direct connection too; fake addresses a customer injects sit on the left, so they have
  no effect. Requests that call Render directly (cron ping, VNPAY IPN) pass through fewer hops, so their `req.ip` is not trustworthy:
  anyone calling `onrender.com` directly with a forged `x-forwarded-for` can choose the IP the API sees, and so bypass the rate limit. Accepted
  for the demo; for real sales go back to a VPS behind Caddy, where the API only accepts connections from the proxy.

Errors met while deploying, now fixed:

- Render ran `dockerCommand: sh -c "…"` as a single command name (`not found`, exit 127): changed to the single command
  `pnpm start:migrate`. A service created from a Blueprint keeps the old command in Settings, which must be edited by hand.
- The wizard's hidden input field caused keys to be pasted several times: the wizard now checks the key format and can resume from a stage.
- A new Netlify site has login protection on by default (401 on every path): turned off under Visitor access.
- `NUXT_API_BASE` was not yet in effect for Functions, so SSR called `localhost:3001` (502 on product pages, empty home page):
  the variable needs the Functions scope, then a redeploy.
