# 08: Chuyển hẳn `/admin` sang SPA và xóa admin khỏi Nuxt

**What to build:**
- `/admin/**` do SPA phục vụ ở local, trong Docker và trên demo. Nuxt không còn code admin.

**Blocked by:** 03, 04, 05, 06, 07

**Status:** needs-triage

- [ ] Docker: `admin/Dockerfile` (build tĩnh, phục vụ bằng `caddy file_server`, SPA fallback về `index.html`). `docker-compose.yml` thêm service `admin`; `Caddyfile` thêm `handle /admin*`.
- [ ] `/admin` không có dấu `/` cuối phải mở được SPA trên cả Caddy lẫn Netlify (ticket 02: Vite chỉ phục vụ `/admin/`; router tự bỏ dấu `/` cuối).
- [ ] Netlify: build command build cả admin, chép `admin/dist` vào `web/dist/admin`; redirect `/admin/*` → `/admin/index.html` 200 (sau `/api/*`); `[[headers]]` cho `/admin/*` (no-store, noindex), riêng `/admin/assets/*` thì cache lâu.
- [ ] Xóa `web/app/pages/admin`, `components/admin`, `layouts/admin.vue`, `middleware/admin-auth.ts`, `assets/admin.css`, `utils/adminMenu.ts`, `useAdminSession`, `page-meta.d.ts` (nếu chỉ admin dùng), `routeRules['/admin/**']`.
- [ ] CI: job unit test chạy thêm test admin; job smoke/E2E dựng thêm admin.
- [ ] Sửa `docs/deploy.md` (bước build mới), `docs/agents/local-walkthrough.md`, README, mục "Web" trong `CODING_STANDARDS.md` cho phần admin.
- [ ] `pnpm smoke` và `pnpm e2e` xanh mà không sửa test.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
