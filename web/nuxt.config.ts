import { fileURLToPath } from 'node:url'

// Short Nuxt server cache for heavily read customer pages; publishes or archives show within this many seconds.
// The cache key includes the query (`?sku=`, filters); error pages are not cached.
const SHORT_CACHE = { swr: 60 }

// Built for Cloudflare Workers with NITRO_PRESET=cloudflare_module; CF_API_ORIGIN is the API the Worker proxies to.
const onCloudflare = process.env.NITRO_PRESET?.startsWith('cloudflare') ?? false
const CF_API_ORIGIN = process.env.CF_API_ORIGIN ?? 'https://atelier-demo-api.onrender.com'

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
    public: {
      // Public website base URL, for canonical, Open Graph, sitemap. Override with NUXT_PUBLIC_SITE_URL.
      siteUrl: 'http://localhost',
    },
  },
  routeRules: {
    '/san-pham/**': SHORT_CACHE,
    '/danh-muc/**': SHORT_CACHE,
    // Cloudflare Workers (spike): the Worker proxies /api to Render, keeping web and API same-origin like Caddy and
    // Netlify do. Elsewhere Caddy or netlify.toml answer /api before Nuxt.
    ...(onCloudflare ? { '/api/**': { proxy: `${CF_API_ORIGIN}/api/**` } } : {}),
  },
  nitro: {
    handlers: onCloudflare ? [{ route: '/admin/**', handler: '~~/cloudflare/admin-fallback.ts' }] : [],
  },
})
