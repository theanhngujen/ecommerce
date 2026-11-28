# 05: Admin feature `order` và `payment`

**What to build:**
- Chuyển các trang đơn hàng và thanh toán sang `admin/src/features/order/` và `admin/src/features/payment/`.

**Blocked by:** 02

**Status:** resolved

- [x] `order`: `orders/index`, `orders/[code]`; FulfillmentPanel, ExceptionsPanel, CancelPaidForm.
- [x] `payment`: `reconciliation`; ReconciliationPanel, RefundPanel. Trang chi tiết đơn dùng RefundPanel qua `features/payment/index.ts`.
- [x] Gọi API qua `api.ts`. Các bước giao hàng, hủy đã nhận tiền và hoàn tiền vẫn gửi đúng body và hiện đúng lỗi như trước.
- [ ] Mở thử: đi trọn một đơn từ chuẩn bị tới giao, hủy đơn đã trả, đối soát. Đã chạy với API giả lập; chưa chạy với API thật, xem bên dưới.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-28):**
- ExceptionsPanel đã chuyển sang `features/report` từ ticket 02 (trang tổng quan dùng nó), nên ticket này không chuyển lại.
- Mọi thao tác trên đơn (hủy chưa trả, hủy đã trả, các bước giao hàng, đối soát, hoàn tiền) đều trả về `AdminOrder` đã parse sẵn trong `api.ts`. Vì vậy `setOrder` của trang chi tiết nhận thẳng `AdminOrder`, và FulfillmentPanel emit `AdminOrder` thay cho `unknown`.
- Trang chi tiết đơn lấy ReconciliationPanel, RefundPanel từ `features/payment/index.ts` và `voucherValueLabel` từ `features/voucher/index.ts`. Order export `CancelPaidForm` cho trang yêu cầu hỗ trợ (ticket 06).
- `voucherLabels.ts` chuyển trước vào `features/voucher/` (thêm import `formatVnd`), vì đơn hàng, voucher và báo cáo cùng dùng. Các trang voucher chuyển ở ticket 06.
- Body hủy đơn đã trả có kiểu theo `CancelPaidOrderRequest` của shared. Body bước giao hàng và hoàn tiền để `Record<string, unknown>`, vì mỗi bước một dạng; API validate như trước.
- Kiểm local: typecheck, lint, test xanh; `vite build` qua. Docker Desktop vẫn tắt, nên chạy Chromium (Playwright) với API giả lập, 19/19 bước qua. Dữ liệu mẫu `AdminOrder` đã được kiểm hợp lệ bằng chính schema của shared trước khi dùng.
  - Danh sách đơn và trang đối soát hiện đúng.
  - Chi tiết đơn hiện mã đơn, dòng hàng, khách và voucher ("10%, tối đa 500.000 ₫").
  - "Bắt đầu chuẩn bị" gửi `POST …/prepare`, trạng thái chuyển sang "Đang chuẩn bị".
  - Ghi chuyển khoản hoàn tiền gửi `{ bankReference, transferredOn }`, khoản hoàn chuyển sang "Đã hoàn".
  - Hủy đơn đã trả gửi `{ cause, refundAmount }`; form đóng, đơn "Đã hủy".
  - Khối đối soát: khoản "Trả thừa" bấm hoàn tiền thì gửi `POST /api/admin/reconciliation/:id/refund` và hiện "Đã tạo khoản hoàn tiền".
  - Chưa thử với API thật, cũng chưa thử các bước giao, giao lỗi, nhận hàng hoàn về.
