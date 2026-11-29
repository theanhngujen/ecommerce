# 11: Web: layer `account`, `support`, `content`, `chatbot` và dọn dẹp

**What to build:**
- Chuyển nốt các trang khách; `web/app/` chỉ còn khung.

**Blocked by:** 10

**Status:** resolved

- [x] `account`: `dang-ky`, `dang-nhap`, `quen-mat-khau`, `dat-lai-mat-khau`, `xac-minh-email`, `tai-khoan/index`; useCustomerSession.
- [x] `support`: `yeu-cau/[code]`, `tai-khoan/yeu-cau/[code]`; SupportRequests, SupportThread; supportClient.
- [x] `content`: `trang/[slug]`.
- [x] `chatbot`: ChatWidget, chat. Test `chat.test.ts` đổi import.
- [x] `web/app/` chỉ còn `app.vue`, `error.vue`, `layouts/default.vue`, `assets/`. Bỏ khai báo `components.dirs` trong `nuxt.config.ts` nếu không cần nữa.
- [x] Sửa mục "Web" trong `CODING_STANDARDS.md`: quy tắc layer, quy tắc trang không gọi API, ranh giới feature.
- [x] Typecheck, lint, test, `pnpm smoke`, `pnpm e2e` xanh.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-29):**
- `account`:
  - `accountApi` (quên mật khẩu, đặt lại mật khẩu, xác minh email, gửi lại thư xác minh) và `useAccountApi()`, `useEmailVerification(token)` (giữ key `verify-email`, chạy lúc render phía server).
  - `useCustomerSession` nằm ở layer này. Mọi layer khác dùng nó qua auto-import để lấy `accountFetch`, `optionalAuthFetch`.
- `support`: `supportClient.ts` vốn đã là lớp gọi API của support (client theo tài khoản, link đơn, link liên hệ), nên giữ nguyên tên và nội dung, chỉ dời vào layer.
- `content`:
  - `contentApi` (`page`, `footer`) và `useContentPage(slug)`, `useSiteFooter()` (giữ key `page-<slug>`, `site-footer`).
  - Chân trang trong `layouts/default.vue` giờ dùng `useSiteFooter()`; menu đã dùng `useSiteMenu()` từ ticket 09. Layout không còn gọi `$fetch`.
- `chatbot`: `chatApi` (`status`, `conversation`, `send`, `handoff`) và `useChatApi()`. Chuyển cho nhân viên đi qua `optionalAuthFetch`, để yêu cầu gắn vào tài khoản khi khách đã đăng nhập.
- `components.dirs` chỉ còn thư mục component của web-kit. Component trong `layers/*/app/components` do Nuxt tự quét.
- Mục "Web" của `CODING_STANDARDS.md` thêm quy tắc layer của web khách:
  - khuôn thư mục của một layer;
  - trang không gọi API, `<feature>Api.ts` nhận hàm fetch;
  - tên export phải là duy nhất;
  - không dùng hàm trong `utils/` của layer khác;
  - không dùng `~/` trong layer.

  README cập nhật mô tả `web/`.
- Test:
  - `chat.test.ts` đổi import.
  - `accountContentChatApi.test.ts` (5 test): kiểu fetch của từng lệnh, mã hóa slug, chân trang gọi song song hai API, chatbot chuyển cho nhân viên qua `optionalAuth`.
- Kiểm local:
  - Test web 34/34; typecheck, lint xanh; `nuxt build` qua.
  - `pnpm smoke` 35/35.
  - `pnpm e2e` 14/14 (gồm support và chatbot).
