# 11: Web: layer `account`, `support`, `content`, `chatbot` và dọn dẹp

**What to build:**
- Chuyển nốt các trang khách; `web/app/` chỉ còn khung.

**Blocked by:** 10

**Status:** needs-triage

- [ ] `account`: `dang-ky`, `dang-nhap`, `quen-mat-khau`, `dat-lai-mat-khau`, `xac-minh-email`, `tai-khoan/index`; useCustomerSession.
- [ ] `support`: `yeu-cau/[code]`, `tai-khoan/yeu-cau/[code]`; SupportRequests, SupportThread; supportClient.
- [ ] `content`: `trang/[slug]`.
- [ ] `chatbot`: ChatWidget, chat. Test `chat.test.ts` đổi import.
- [ ] `web/app/` chỉ còn `app.vue`, `error.vue`, `layouts/default.vue`, `assets/`. Bỏ khai báo `components.dirs` trong `nuxt.config.ts` nếu không cần nữa.
- [ ] Sửa mục "Web" trong `CODING_STANDARDS.md`: quy tắc layer, quy tắc trang không gọi API, ranh giới feature.
- [ ] Typecheck, lint, test, `pnpm smoke`, `pnpm e2e` xanh.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
