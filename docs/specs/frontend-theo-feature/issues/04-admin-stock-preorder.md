# 04: Admin feature `stock` và `preorder`

**What to build:**
- Chuyển các trang tồn kho và đặt trước sang `admin/src/features/stock/` và `admin/src/features/preorder/`.

**Blocked by:** 02

**Status:** needs-triage

- [ ] `stock`: `stock/index`, `stock/movements`, `stock/receipts/index`, `stock/receipts/[id]`.
- [ ] `preorder`: `preorders/index`, `preorders/new`, `preorders/[id]`, `preorders/attention`; PreorderCampaignForm.
- [ ] Gọi API qua `api.ts` của từng feature. Chỗ nào cần dữ liệu của catalog (chọn biến thể) thì dùng phần `features/catalog/index.ts` export ra.
- [ ] Mở thử: tạo phiếu nhập, chia hàng về cho đơn đặt trước, tạo đợt đặt trước.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
