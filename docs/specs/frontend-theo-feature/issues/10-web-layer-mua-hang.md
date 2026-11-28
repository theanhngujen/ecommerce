# 10: Web: layer `checkout`, `voucher`, `order`, `payment`, `preorder`

**What to build:**
- Chuyển luồng mua hàng của khách sang layer theo khuôn của ticket 09.

**Blocked by:** 09

**Status:** needs-triage

- [ ] `checkout`: `gio-hang`, `dat-mua`; CheckoutContactFields; useCart, cart, useShippingForm.
- [ ] `voucher`: VoucherField, VoucherConflictBox; useVoucherCode, voucherReasons.
- [ ] `order`: `don-hang/[code]`, `tai-khoan/don-hang/[code]`; OrderView, AccountOrders; orderToken.
- [ ] `payment`: `thanh-toan-gia-lap`.
- [ ] `preorder`: `dat-truoc/[variantId]`.
- [ ] Gọi API qua `utils/<feature>Api.ts` và composable. Test `cart.test.ts` đổi import.
- [ ] E2E `purchase`, `preorder`, `voucher`, `refund` xanh.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
