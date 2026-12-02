import { fileURLToPath } from 'node:url'

// Short Nuxt server cache for heavily read customer pages; publishes or archives show within this many seconds.
// The cache key includes the query (`?sku=`, filters); error pages are not cached.
const SHORT_CACHE = { swr: 60 }

// Built for Cloudflare Workers with NITRO_PRESET=cloudflare_module: the Worker also answers /api and /admin
// (web/cloudflare/), which Caddy or netlify.toml answer elsewhere.
const onCloudflare = process.env.NITRO_PRESET?.startsWith('cloudflare') ?? false

// Shared code lives in the web-kit package (ADR 0019); Nuxt auto-imports it like local utils and components.
const webKit = (dir: string) => fileURLToPath(new URL(`../web-kit/src/${dir}`, import.meta.url))

export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  devtools: { enabled: false },
  modules: ['@nuxtjs/tailwindcss'],
  app: {
    head: {
      htmlAttrs: { lang: 'vi' },
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
        },
      ],
    },
  },
  tailwindcss: {
    cssPath: '~/assets/css/tailwind.css',
    configPath: 'tailwind.config.ts',
  },
  imports: {
    dirs: [webKit('session'), webKit('errors'), webKit('format'), webKit('labels'), webKit('support')],
  },
  // Feature components live in layers/*/app/components, which Nuxt scans by itself; web/app holds only the shell.
  components: {
    dirs: [{ path: webKit('components'), extensions: ['.vue'] }],
  },
  runtimeConfig: {
    // API address the Nuxt server calls during SSR (inside the Docker network).
    // Override with NUXT_API_BASE.
    apiBase: 'http://localhost:3001',
    // Cloudflare Workers: sent with proxied /api requests so the API trusts their X-Forwarded-For (ADR 0021). A Worker
    // secret (NUXT_PROXY_SECRET), never in wrangler.jsonc; equal to PROXY_SECRET on the API.
    proxySecret: '',
    public: {
      // Public website base URL, for canonical, Open Graph, sitemap. Override with NUXT_PUBLIC_SITE_URL.
      siteUrl: 'http://localhost',
    },
  },
  routeRules: {
    '/san-pham/**': SHORT_CACHE,
    '/danh-muc/**': SHORT_CACHE,
  },
  nitro: {
    handlers: onCloudflare
      ? [
          { route: '/api/**', handler: '~~/cloudflare/api-proxy.ts' },
          { route: '/admin/**', handler: '~~/cloudflare/admin-fallback.ts' },
        ]
      : [],
  },
})
