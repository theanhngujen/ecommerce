import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// Pure logic only (guard, permissions); pages are covered by E2E.
export default defineConfig({
  plugins: [vue()],
  // Root-relative, so files keep one URL (/src/...); an absolute path differs in drive-letter case on Windows and
  // loads a second copy of modules such as the session.
  resolve: { alias: { '@': '/src' } },
  test: { include: ['test/**/*.test.ts'] },
})
