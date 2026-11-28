# 06: Admin feature `voucher`, `checkout`, `support`

**What to build:**
- Chuyển các trang mã giảm giá, phí vận chuyển và hỗ trợ/đổi trả sang các feature tương ứng.

**Blocked by:** 02

**Status:** needs-triage

- [ ] `voucher`: `vouchers/index`, `vouchers/new`, `vouchers/[id]`; VoucherForm.
- [ ] `checkout`: `shipping-fees`.
- [ ] `support`: `support/index`, `support/new`, `support/[code]`, `return-windows`; SupportReturnPanel, SupportWarrantyPanel; các component Support* lấy từ web-kit.
- [ ] Gọi API qua `api.ts`. Link từ yêu cầu hỗ trợ sang đơn hàng lọc bằng `canOpen`.
- [ ] Mở thử: tạo voucher, sửa phí vận chuyển, xử lý một yêu cầu đổi trả có ảnh.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
