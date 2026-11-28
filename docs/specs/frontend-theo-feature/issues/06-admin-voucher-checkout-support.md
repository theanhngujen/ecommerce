# 06: Admin feature `voucher`, `checkout`, `support`

**What to build:**
- Chuyển các trang mã giảm giá, phí vận chuyển và hỗ trợ/đổi trả sang các feature tương ứng.

**Blocked by:** 02

**Status:** resolved

- [x] `voucher`: `vouchers/index`, `vouchers/new`, `vouchers/[id]`; VoucherForm.
- [x] `checkout`: `shipping-fees`.
- [x] `support`: `support/index`, `support/new`, `support/[code]`, `return-windows`; SupportReturnPanel, SupportWarrantyPanel; các component Support* lấy từ web-kit.
- [x] Gọi API qua `api.ts`. Link từ yêu cầu hỗ trợ sang đơn hàng lọc bằng `canOpen`.
- [ ] Mở thử: tạo voucher, sửa phí vận chuyển, xử lý một yêu cầu đổi trả có ảnh. Đã chạy với API giả lập; chưa chạy với API thật, xem bên dưới.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-28):**
- `attachAll` (tải lần lượt ảnh vào một tin nhắn) chuyển từ `web/app/utils/supportClient.ts` sang `web-kit/src/support/attachAll.ts`, vì trang khách và admin cùng dùng. `web/nuxt.config.ts` thêm `webKit('support')` vào `imports.dirs`, nên web vẫn auto-import như cũ.
- Phụ thuộc chéo đi qua `index.ts`:
  - Catalog export thêm `listCategories`, cho form voucher giới hạn theo danh mục.
  - Order export `getOrder` và `CancelPaidForm`, cho trang tạo yêu cầu và trang chi tiết yêu cầu.
  - Account có `api.ts` với `listStaff` để giao việc; ticket 07 dùng tiếp file này.
- vue-tsc báo `Property 'value' does not exist` ở `SALE_TYPE_LABELS[t]` khi biến này nằm trong một arrow function của template và được import tường minh; bản Nuxt dùng auto-import nên không gặp. Phép ghép nhãn chuyển thành hàm `saleTypesLabel(types)` trong `voucherLabels.ts`. Trang danh sách và trang chi tiết voucher dùng hàm này; text hiển thị không đổi.
- Kiểu body:
  - Voucher: `Partial<VoucherCreate>`, như form vẫn emit.
  - Phí giao: draft có `null`.
  - Hạn đổi trả: theo `ReturnWindowItem`.
  - Tạo yêu cầu hộ khách: kiểu lỏng, vì `kind` và `lines` ghép theo điều kiện, mà `AdminCreateSupportRequest` là union theo `kind`.
  - Các thao tác trên yêu cầu (`reply`, `assign`, `claim`, các bước đổi trả, bảo hành) đi qua `supportAction(code, action, body)`, trả về `AdminSupportRequest`.
- Kiểm local: typecheck, lint, test xanh; `vite build` và `nuxt build` qua. Docker Desktop vẫn tắt, nên chạy Chromium (Playwright) với API giả lập, 20/20 bước qua. Dữ liệu mẫu (`Voucher`, `AdminSupportRequest`, `ShippingFeeConfig`, `ReturnWindowList`) đã được kiểm hợp lệ bằng schema của shared.
  - 8 trang hiện đúng tiêu đề, không có lỗi JS.
  - Danh sách voucher hiện "Hàng sẵn, Đặt trước".
  - Tạo voucher gửi `POST` với mã, loại, phần trăm, rồi chuyển sang trang voucher mới.
  - Lưu phí giao gửi `PUT` với `defaultFee` và `freeShippingThreshold`.
  - Hạn đổi trả: để trống một loại thì gửi `days: null` cho loại đó.
  - Yêu cầu hỗ trợ: trả lời kèm ảnh gửi `reply`, rồi tải ảnh vào đúng tin vừa gửi; tin trả lời hiện ra. Mở form hủy đơn thì nạp đơn qua feature order và hiện CancelPaidForm.
  - Chưa thử với API thật, cũng chưa thử các bước đổi hàng, nhận hàng trả về và bảo hành.
