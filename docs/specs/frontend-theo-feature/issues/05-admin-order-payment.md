# 05: Admin feature `order` và `payment`

**What to build:**
- Chuyển các trang đơn hàng và thanh toán sang `admin/src/features/order/` và `admin/src/features/payment/`.

**Blocked by:** 02

**Status:** needs-triage

- [ ] `order`: `orders/index`, `orders/[code]`; FulfillmentPanel, ExceptionsPanel, CancelPaidForm.
- [ ] `payment`: `reconciliation`; ReconciliationPanel, RefundPanel. Trang chi tiết đơn dùng RefundPanel qua `features/payment/index.ts`.
- [ ] Gọi API qua `api.ts`. Các bước giao hàng, hủy đã nhận tiền và hoàn tiền vẫn gửi đúng body và hiện đúng lỗi như trước.
- [ ] Mở thử: đi trọn một đơn từ chuẩn bị tới giao, hủy đơn đã trả, đối soát.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
