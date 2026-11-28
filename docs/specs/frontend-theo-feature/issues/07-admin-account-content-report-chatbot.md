# 07: Admin feature `account`, `content`, `report`, `chatbot`

**What to build:**
- Chuyển các trang admin còn lại. Sau ticket này, mọi trang `/admin/**` đã có trong SPA.

**Blocked by:** 02

**Status:** needs-triage

- [ ] `account`: `staff`, `audit` (thêm vào feature đã có từ ticket 02).
- [ ] `content`: `pages/index`, `pages/[id]`, `legal-info`.
- [ ] `report`: `reports` (gồm `reports.vue` và `reports/*`: index, revenue, stock, vouchers, returns, cancellations, collections); ReportExportButton, useReportPeriod.
- [ ] `chatbot`: `chatbot/index`, `chatbot/report`, `chatbot/conversations/index`, `chatbot/conversations/[id]`.
- [ ] So danh sách route của SPA với `web/app/pages/admin`: không thiếu trang nào.
- [ ] Mở thử: thêm nhân viên, xem nhật ký, xuất báo cáo, xem hội thoại chatbot.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
