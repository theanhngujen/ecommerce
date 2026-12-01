// Builds the customer web (Nuxt) for Cloudflare Workers and puts the admin SPA (ADR 0019) under /admin in the same
// static assets, mirroring web/netlify.toml: /admin/* rewrites to the SPA entry, staff pages are no-store and noindex.
// Run from the repo root: node scripts/build-web-cloudflare.ts, then deploy with wrangler from web/ (web/wrangler.jsonc).
import { execSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdirSync } from 'node:fs'

const run = (cmd: string, env: Record<string, string> = {}) =>
  execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } })

run('pnpm --filter @ecommerce/web... --filter @ecommerce/admin... build', { NITRO_PRESET: 'cloudflare_module' })

const pub = 'web/.output/public'
mkdirSync(`${pub}/admin`, { recursive: true })
cpSync('admin/dist', `${pub}/admin`, { recursive: true })

// Client routes of the SPA (/admin/login…) are answered by web/cloudflare/admin-fallback.ts: a `/admin/*` rewrite in
// `_redirects` would loop onto /admin/index.html itself, and Workers assets ignore it. Headers for files served directly:
appendFileSync(`${pub}/_headers`, '\n/admin/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex, nofollow\n')
console.log('Built web/.output for Cloudflare Workers')
