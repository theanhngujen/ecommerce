# 10: Web: layer `checkout`, `voucher`, `order`, `payment`, `preorder`

**What to build:**
- Chuyển luồng mua hàng của khách sang layer theo khuôn của ticket 09.

**Blocked by:** 09

**Status:** resolved

- [x] `checkout`: `gio-hang`, `dat-mua`; CheckoutContactFields; useCart, cart, useShippingForm.
- [x] `voucher`: VoucherField, VoucherConflictBox; useVoucherCode, voucherReasons.
- [x] `order`: `don-hang/[code]`, `tai-khoan/don-hang/[code]`; OrderView, AccountOrders; orderToken.
- [x] `payment`: `thanh-toan-gia-lap`.
- [x] `preorder`: `dat-truoc/[variantId]`.
- [x] Gọi API qua `utils/<feature>Api.ts` và composable. Test `cart.test.ts` đổi import.
- [x] E2E `purchase`, `preorder`, `voucher`, `refund` xanh.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-29):**
- Khác catalog, các lệnh gọi ở luồng mua hàng chạy trên trình duyệt khi khách thao tác (báo giá, đặt đơn, hủy, trả phần còn lại), và dùng ba kiểu fetch:
  - `$fetch` công khai (báo giá, link tra cứu có token);
  - `optionalAuthFetch` (đặt đơn: gửi token khi khách đã đăng nhập);
  - `accountFetch` (đơn của tài khoản, địa chỉ lần trước).
- `<feature>Api(fetches)` nhận đúng các fetch nó cần. Composable `use<Feature>Api()` gắn chúng với `$fetch` và `useCustomerSession()`. Trang và component chỉ gọi composable.
  - `checkoutApi`: `quote`, `place`, `lastShippingAddress`.
  - `orderApi`:
    - `byToken.get` (có `refresh` cho trang kết quả), `byToken.cancel`, `byToken.payRemainder`;
    - `account.list`, `account.get`, `account.cancel`, `account.payRemainder`.
  - `paymentApi`: `forwardVnpayReturn`, `simulatePaid`, `simulateExpired`.
  - `preorderApi`: `quote`, `place`.
- `browserFetch()` (ép `$fetch` về kiểu hàm thường, như `supportClient` đã làm) nằm ở layer `shared`, vì mọi layer cùng dùng.
- Composable của layer này gọi composable của layer khác qua auto-import, như quy ước trong spec:
  - trang đặt trước dùng `useShippingForm`, `useVoucherCode`;
  - trang tra cứu đơn dùng `usePaymentApi` để chuyển kết quả VNPAY.
- `voucher` chỉ có component và composable, không gọi API riêng: báo giá kèm mã đi qua `checkoutApi.quote` và `preorderApi.quote`.
- `CheckoutContactFields` import kiểu từ `~/composables/useShippingForm`. Trong layer, `~` vẫn trỏ về `web/app`, nên đổi sang đường dẫn tương đối.
- Kiểu tham số của `paymentApi` khớp với dữ liệu trang thật sự gửi (số tiền có thể `null`, mã giao dịch có thể trống, kết quả VNPAY là query). API vẫn validate như trước.
- Test:
  - `cart.test.ts` đổi import.
  - `purchaseApi.test.ts` (7 test): mỗi lệnh đi qua đúng fetch (đặt đơn qua `optionalAuth`, địa chỉ qua `account`); token và `refresh` nằm trong query; mã đơn được mã hóa; kết quả VNPAY và lệnh giả lập gửi đúng body.
- Kiểm local:
  - Test web 29/29; typecheck, lint xanh; `nuxt build` qua.
  - `pnpm smoke` 35/35.
  - `pnpm e2e` 14/14 (gồm purchase, preorder, voucher, refund).
