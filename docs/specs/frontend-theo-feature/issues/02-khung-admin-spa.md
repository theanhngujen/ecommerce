# 02: Khung admin SPA

**What to build:**
- Dựng project `admin/` (Vue 3 + Vite + vue-router, base `/admin/`), đủ để đăng nhập và thấy trang tổng quan. Đây cũng là mẫu cho các feature chuyển sau.

**Blocked by:** 01

**Status:** resolved

- [x] Workspace `@ecommerce/admin`: `vite.config.ts` (base `/admin/`, proxy `/api` khi dev), Tailwind dùng preset của web-kit cùng `admin.css`, script `dev`/`build`/`typecheck`/`test`.
- [x] `src/app/`: `router.ts` gộp routes của các feature, `AdminLayout.vue` (chuyển từ `layouts/admin.vue`), `menu.ts` (chuyển từ `utils/adminMenu.ts`, web vẫn giữ bản cũ tới ticket 08), `HomePage.vue` (từ `pages/admin/index.vue`).
- [x] `src/shared/useAdminSession.ts`: như bản web, nhưng điều hướng qua router; dùng `createTokenSession` của web-kit.
- [x] Guard: chưa đăng nhập thì thử refresh rồi mới về `/admin/login`, nạp profile, thiếu `meta.permission` thì về `/admin`. Unit test cho guard và `canOpen`.
- [x] Feature `account`: trang login (cũng là feature mẫu: `routes.ts`, `api.ts`, `pages/`, `index.ts`).
- [x] ESLint: thêm `admin/` vào config, thêm `no-restricted-imports` chặn import file bên trong feature khác.
- [ ] Chạy dev, đăng nhập bằng tài khoản seed, thấy menu và trang tổng quan. Link tới trang chưa chuyển tạm thời trả 404 của SPA. Đã chạy với API giả lập; chưa chạy với API thật, xem bên dưới.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-28):**
- Router dùng history base `/`, đường dẫn route giữ tiền tố `/admin/...`. Vite chỉ dùng base `/admin/` cho assets. Nhờ vậy mọi `to="/admin/..."` và `ADMIN_PAGE_PERMISSIONS` giữ nguyên khi chuyển trang.
- `menu.ts` nằm trong `src/shared/`, không nằm trong `src/app/`: `canOpen` của session cần nó, và `shared` không được phụ thuộc vào `app`. Trang tổng quan nằm ở `src/app/home/` (gồm `HomePage.vue` và `homeApi.ts`). Đã sửa cây thư mục trong spec.
- Quyền tách thành hàm thuần (`shared/permissions.ts`: `hasPermission`, `canOpenPage`) để test được; session chỉ bọc lại.
- `useAdminSession` không import router. Router đăng ký nơi cần chuyển tới khi hết phiên bằng `onSignedOut(...)`, tránh vòng import với các trang. Hàm `adminFetch` được export riêng để `api.ts` của feature gọi thẳng.
- Guard (`app/guard.ts`) giữ hành vi của middleware cũ. Thêm một điểm: lỗi 401 khi nạp profile thì về `/admin/login`, thay vì để lỗi làm hỏng lượt điều hướng. Route có `meta.public` (trang đăng nhập) thì bỏ qua guard; `meta.layout: false` thì không bọc layout.
- Router bỏ dấu `/` cuối đường dẫn (`/admin/` → `/admin`), để menu và breadcrumb nhận đúng trang. Dev/preview: middleware Vite chuyển `/admin` sang `/admin/`, vì Vite chỉ phục vụ entry dưới base. Ticket 08 phải xử lý `/admin` không có dấu `/` trên Caddy và Netlify.
- `mount` chạy sau `router.isReady()`, nên guard chạy xong thì trang mới hiện, không chớp layout trước trang đăng nhập. `scrollBehavior` giống Nuxt.
- Trang tổng quan cần ProductStatusBadge, ExceptionsPanel và auditActionLabel. Ba thứ này được chép trước vào `features/catalog`, `features/report`, `features/account` (bản trong web xóa ở ticket 08). ExceptionsPanel gọi API qua `features/report/api.ts`.
- Biến màu (`:root`, `.dark`) chuyển từ `web/app/assets/css/tailwind.css` sang `web-kit/src/styles/tokens.css`; web và admin cùng `@import`. Đã kiểm tra CSS build của web vẫn đủ biến.
- `web-kit/tailwind-preset.ts` khai kiểu `Partial<Config>`, vì `satisfies` làm `darkMode` thành `string[]` và Tailwind không nhận.
- `index.html` có `<title>Quản trị Atelier</title>` và `robots noindex` (bản Nuxt không có title riêng). Link "Xem website khách" là thẻ `<a href="/">` thường, vì trang khách nằm ngoài SPA.
- ESLint: `admin/src` bật `no-undef` với globals trình duyệt, áp luật a11y của form. Luật ranh giới: import feature khác chỉ qua `@/features/<tên>/index.ts`; import tương đối không được ra khỏi feature (file trong feature nằm sâu tối đa một thư mục). Đã thử một file vi phạm, ESLint báo đúng hai lỗi.
- Kiểm local: typecheck, lint, test (web 18, web-kit 3, admin 8) xanh; `vite build` và `nuxt build` qua. Docker Desktop tắt nên chưa đăng nhập bằng API thật. Đã chạy SPA trên Chromium (Playwright) với API giả lập qua `page.route`, 18/18 bước qua: chưa đăng nhập thì về trang login, trang login không có sidebar; đăng nhập xong thấy trang tổng quan với số đếm đúng; menu lọc theo quyền; không có ExceptionsPanel khi thiếu `report.view`; trang chưa chuyển hiện 404 của SPA; breadcrumb đúng; tải lại trang vẫn giữ phiên nhờ refresh; vào thẳng `/admin` được; đăng xuất về login; tokens đã nạp; không có lỗi JS.
