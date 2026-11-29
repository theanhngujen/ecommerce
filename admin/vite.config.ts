import vue from '@vitejs/plugin-vue'
import type { Connect } from 'vite'
import { defineConfig, type Plugin } from 'vite'

// Vite serves only `/admin/` under its base; send the bare `/admin` (typed or bookmarked) there, as production does.
const bareAdmin: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url !== '/admin' && !req.url?.startsWith('/admin?')) return next()
  res.writeHead(302, { Location: req.url.replace('/admin', '/admin/') })
  res.end()
}
const redirectBareAdmin: Plugin = {
  name: 'redirect-bare-admin',
  configureServer: (server) => void server.middlewares.use(bareAdmin),
  configurePreviewServer: (server) => void server.middlewares.use(bareAdmin),
}

// The admin SPA is served at /admin/ on the same origin as /api, so the staff refresh cookie (host-only,
// SameSite=Strict, ADR 0001) keeps working without CORS (ADR 0019). In dev, /api goes to the local stack behind Caddy.
export default defineConfig({
  base: '/admin/',
  plugins: [vue(), redirectBareAdmin],
  // Root-relative, so files keep one URL (/src/...); an absolute path differs in drive-letter case on Windows and
  // loads a second copy of modules such as the session.
  resolve: { alias: { '@': '/src' } },
  server: {
    port: 5173,
    proxy: { '/api': { target: process.env.ADMIN_API_PROXY ?? 'http://localhost', changeOrigin: false } },
  },
})
