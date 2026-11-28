# 02: Khung admin SPA

**What to build:**
- Dựng project `admin/` (Vue 3 + Vite + vue-router, base `/admin/`), đủ để đăng nhập và thấy trang tổng quan. Đây cũng là mẫu cho các feature chuyển sau.

**Blocked by:** 01

**Status:** needs-triage

- [ ] Workspace `@ecommerce/admin`: `vite.config.ts` (base `/admin/`, proxy `/api` khi dev), Tailwind dùng preset của web-kit cùng `admin.css`, script `dev`/`build`/`typecheck`/`test`.
- [ ] `src/app/`: `router.ts` gộp routes của các feature, `AdminLayout.vue` (chuyển từ `layouts/admin.vue`), `menu.ts` (chuyển từ `utils/adminMenu.ts`, web vẫn giữ bản cũ tới ticket 08), `HomePage.vue` (từ `pages/admin/index.vue`).
- [ ] `src/shared/useAdminSession.ts`: như bản web, nhưng điều hướng qua router; dùng `createTokenSession` của web-kit.
- [ ] Guard: chưa đăng nhập thì thử refresh rồi mới về `/admin/login`, nạp profile, thiếu `meta.permission` thì về `/admin`. Unit test cho guard và `canOpen`.
- [ ] Feature `account`: trang login (cũng là feature mẫu: `routes.ts`, `api.ts`, `pages/`, `index.ts`).
- [ ] ESLint: thêm `admin/` vào config, thêm `no-restricted-imports` chặn import file bên trong feature khác.
- [ ] Chạy dev, đăng nhập bằng tài khoản seed, thấy menu và trang tổng quan. Link tới trang chưa chuyển tạm thời trả 404 của SPA.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
