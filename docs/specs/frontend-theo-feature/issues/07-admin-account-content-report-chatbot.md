# 07: Admin feature `account`, `content`, `report`, `chatbot`

**What to build:**
- Chuyển các trang admin còn lại. Sau ticket này, mọi trang `/admin/**` đã có trong SPA.

**Blocked by:** 02

**Status:** resolved

- [x] `account`: `staff`, `audit` (thêm vào feature đã có từ ticket 02).
- [x] `content`: `pages/index`, `pages/[id]`, `legal-info`.
- [x] `report`: `reports` (gồm `reports.vue` và `reports/*`: index, revenue, stock, vouchers, returns, cancellations, collections); ReportExportButton, useReportPeriod.
- [x] `chatbot`: `chatbot/index`, `chatbot/report`, `chatbot/conversations/index`, `chatbot/conversations/[id]`.
- [x] So danh sách route của SPA với `web/app/pages/admin`: không thiếu trang nào.
- [ ] Mở thử: thêm nhân viên, xem nhật ký, xuất báo cáo, xem hội thoại chatbot. Đã chạy với API giả lập; chưa chạy với API thật, xem bên dưới.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-28):**
- Báo cáo dùng route lồng nhau: `/admin/reports` (trang cha chứa các tab và form chọn kỳ) có `children` cho 6 tab. Tab con thừa hưởng `meta.permission` của trang cha, vì Vue Router gộp meta. Trang index của Nuxt (chỉ chuyển sang tab doanh thu) đổi thành `redirect` trong route, giữ nguyên query.
- `shared/PageView.vue` và `shared/pageKey.ts` thay `<NuxtPage>` ở mọi tầng. Key của trang là route ở đúng tầng với param đã điền, không tính query, giống Nuxt:
  - đổi id (`/admin/products/1` → `/2`) thì trang dựng lại;
  - đổi tab báo cáo thì trang cha giữ nguyên.

  `App.vue` dùng `PageView` ở tầng 0, trang báo cáo dùng ở tầng 1. Có unit test cho `pageKey`.
- `useReportPeriod`, `formatReportPeriod`, `formatReportRate` nằm ở `features/report/composables/`. Report export chúng qua `index.ts` cho trang báo cáo chatbot. `contentPageKind.ts` chuyển vào `features/content/`.
- Trang Tiền thu dùng `resolveComponent('NuxtLink')`, nay thay bằng `RouterLink` import tường minh.
- Script chuyển đổi bỏ sót biến đứng sau dấu spread (`...WARRANTY_OUTCOME_LABELS`), vì regex coi đó là truy cập thuộc tính. Đã sửa script; các import bị sót được thêm tay.
- Đã so danh sách route với `web/app/pages/admin`: mọi trang đều có. `/admin/reports` ứng với cả trang cha lẫn redirect.
- Kiểm local: typecheck, lint, test (admin 11) xanh; `vite build` qua. Docker Desktop vẫn tắt, nên chạy Chromium (Playwright) với API giả lập, 25/25 bước qua. Dữ liệu mẫu của content, pháp lý và chatbot đã được kiểm hợp lệ bằng schema của shared.
  - 9 trang (nhân viên, nhật ký, trang nội dung, chi tiết trang, pháp lý, chatbot, báo cáo chatbot, danh sách và chi tiết hội thoại) hiện đúng tiêu đề.
  - `/admin/reports?from…&to…` chuyển sang tab doanh thu và giữ kỳ. Đổi tab thì giữ kỳ và trang cha không dựng lại. Bấm "Xem" với kỳ mới thì tab tải lại theo kỳ mới. "Xuất Excel" tải file `bao-cao-doanh-thu-<from>-<to>.xlsx`.
  - Tạo nhân viên gửi `POST` đủ trường. Tạo trang nội dung gửi `body: ''` rồi chuyển sang trình soạn; lưu nháp gửi `PUT` với tiêu đề mới.
  - Lưu thông tin pháp lý và cài đặt chatbot gửi `PUT`. Chi tiết hội thoại hiện tin nhắn.
  - Chạy lại các kịch bản ticket 02–06 sau khi đổi sang `PageView`: không có lỗi mới. Bước "trang chưa chuyển hiện 404" của ticket 02 dùng `/admin/reconciliation`, trang này giờ đã có, nên bước đó fail đúng như dự kiến.
  - Chưa thử với API thật. Dữ liệu từng tab báo cáo chưa được giả lập đúng schema; template của các tab không đổi và đã qua typecheck.
