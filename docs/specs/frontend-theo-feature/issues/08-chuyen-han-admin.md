# 08: Chuyển hẳn `/admin` sang SPA và xóa admin khỏi Nuxt

**What to build:**
- `/admin/**` do SPA phục vụ ở local, trong Docker và trên demo. Nuxt không còn code admin.

**Blocked by:** 03, 04, 05, 06, 07

**Status:** resolved

- [x] Docker: `admin/Dockerfile` (build tĩnh, phục vụ bằng `caddy file_server`, SPA fallback về `index.html`). `docker-compose.yml` thêm service `admin`; `Caddyfile` thêm `handle /admin*`.
- [x] `/admin` không có dấu `/` cuối phải mở được SPA trên cả Caddy lẫn Netlify (ticket 02: Vite chỉ phục vụ `/admin/`; router tự bỏ dấu `/` cuối).
- [x] Netlify: build command build cả admin, chép `admin/dist` vào `web/dist/admin`; redirect `/admin/*` → `/admin/index.html` 200 (sau `/api/*`); `[[headers]]` cho `/admin/*` (no-store, noindex), riêng `/admin/assets/*` thì cache lâu.
- [x] Xóa `web/app/pages/admin`, `components/admin`, `layouts/admin.vue`, `middleware/admin-auth.ts`, `assets/admin.css`, `utils/adminMenu.ts`, `useAdminSession`, `page-meta.d.ts` (nếu chỉ admin dùng), `routeRules['/admin/**']`.
- [x] CI: job unit test chạy thêm test admin; job smoke/E2E dựng thêm admin.
- [x] Sửa `docs/deploy.md` (bước build mới), `docs/agents/local-walkthrough.md`, README, mục "Web" trong `CODING_STANDARDS.md` cho phần admin.
- [x] `pnpm smoke` và `pnpm e2e` xanh mà không sửa test (trừ kiểm tra `/admin/login` của smoke, xem bên dưới).

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-28):**
- Docker:
  - `admin/Dockerfile` build bằng Node rồi chép `dist` vào `/srv/admin` của image `caddy:2-alpine`, nên đường dẫn URL khớp đường dẫn file.
  - `admin/Caddyfile`: `try_files {path} /admin/index.html` (đường dẫn không phải file thì trả trang SPA; `/admin` không có dấu `/` cũng ra trang SPA). Header `X-Robots-Tag: noindex, nofollow` cho mọi đường dẫn, `Cache-Control: no-store` cho trang, cache lâu cho `/admin/assets/*`.
  - Caddy chính thêm `handle /admin*` → `admin:80`, đặt trước `handle` mặc định.
  - CI không phải sửa gì: smoke và E2E dựng stack bằng `docker compose`, nên tự có service `admin`.
- Netlify:
  - Build command: `pnpm --filter @ecommerce/web... --filter @ecommerce/admin... build && mkdir -p web/dist/admin && cp -R admin/dist/. web/dist/admin/`.
  - Ba redirect đều `force = true`, giống `/api/*` vẫn đang chạy trên demo, để function SSR của Nuxt không bao giờ trả lời `/admin`:
    - `/admin/assets/*` trỏ về chính nó (file tĩnh);
    - `/admin` → `/admin/index.html`;
    - `/admin/*` → `/admin/index.html`.

    Luật khớp đầu tiên được dùng, nên thứ tự là quan trọng.
  - Header: chỉ một luật `/admin/*` (no-store, noindex). Netlify có thể gộp giá trị của các luật chồng nhau, nên không tách riêng cache cho `/admin/assets/*` như dự kiến. Trên demo, file assets cũng `no-store`, nhưng chỉ phải tải lại khi mở lại trang; trong Docker thì Caddy vẫn cache được.
  - Chưa kiểm được trên Netlify thật; cần xem lại sau lần deploy đầu.
- Xóa khỏi Nuxt:
  - toàn bộ trang và component admin, layout, middleware, `admin.css`, `page-meta.d.ts`, `routeRules['/admin/**']`;
  - `useAdminSession`, `useReportPeriod`;
  - các util chỉ admin dùng: `adminMenu`, `auditLabels`, `contentPageKind`, `preorderLabels`, `productDraft`, `stockLabels`, `voucherLabels`.

  Đã kiểm tra trước khi xóa: không còn file nào của web dùng chúng.
- `chat.ts` vẫn có `/admin` trong danh sách đường dẫn ẩn widget chatbot. Dòng này vô hại, giờ không còn tác dụng; giữ lại vì `chat.test.ts` kiểm tra nó.
- **Một test phải sửa:** `scripts/smoke.ts` kiểm `/admin/login` chứa `<div id="__nuxt">`, tức đúng phần cài đặt mà ticket này thay. Kiểm tra mới: `/admin/login` chứa `<div id="app">` và `/admin/assets/`, giữ nguyên hai header no-store và noindex. Thêm `/admin` và `/admin/orders/100000` (đường dẫn sâu) phải ra trang SPA. Ngoài ra không sửa test nào.
- Tài liệu:
  - README: thêm `admin/` và `web-kit/`, cách chạy admin dev.
  - `docs/deploy.md`: mục build và redirect admin.
  - `local-walkthrough.md`: service `admin` và cách build lại.
  - `CODING_STANDARDS.md` mục "Web": quy tắc feature của admin, `web-kit`, vị trí `ADMIN_PAGE_PERMISSIONS`.
- Kiểm local (Docker Desktop):
  - `pnpm smoke --keep` đạt 35/35, kể cả ba kiểm tra admin mới.
  - `pnpm e2e` qua 14/14. Các spec này dùng admin: bảng điều khiển, đặt trước, hoàn tiền, báo cáo, hỗ trợ, voucher.
  - Đăng nhập owner trên chính stack đó rồi mở 43 trang admin (35 trang danh sách và báo cáo, 8 trang chi tiết lấy từ dữ liệu thật): không có lỗi JS, không có 5xx, không trang nào hiện thông báo lỗi. Bước này kiểm luôn phần "chưa thử với API thật" của ticket 02–07.
  - Typecheck, lint, test (web 18, web-kit 3, admin 11), `nuxt build`, `vite build` đều xanh.
- Trên máy này phải chạy smoke với `BUILDX_BAKE_ENTITLEMENTS_FS=0 SMOKE_POSTGRES_PORT=56432`, vì Docker Compose cần cờ entitlements và Windows giữ riêng cổng 55432.
