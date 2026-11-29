# 04: Admin feature `stock` và `preorder`

**What to build:**
- Chuyển các trang tồn kho và đặt trước sang `admin/src/features/stock/` và `admin/src/features/preorder/`.

**Blocked by:** 02

**Status:** resolved

- [x] `stock`: `stock/index`, `stock/movements`, `stock/receipts/index`, `stock/receipts/[id]`.
- [x] `preorder`: `preorders/index`, `preorders/new`, `preorders/[id]`, `preorders/attention`; PreorderCampaignForm.
- [x] Gọi API qua `api.ts` của từng feature. Chỗ nào cần dữ liệu của catalog (chọn biến thể) thì dùng phần `features/catalog/index.ts` export ra.
- [ ] Mở thử: tạo phiếu nhập, chia hàng về cho đơn đặt trước, tạo đợt đặt trước. Đã chạy với API giả lập; chưa chạy với API thật, xem bên dưới.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-28):**
- Tên trang: `StockPage`, `StockMovementsPage`, `StockReceiptsPage`, `StockReceiptDetailPage`, `PreordersPage`, `PreorderNewPage`, `PreorderDetailPage`, `PreorderAttentionPage`. Quyền trong `routes.ts` giữ như cũ: kho dùng `STOCK_VIEW_PERMISSIONS`; đặt trước dùng `['order.view', 'preorder.manage']`, trang tạo đợt cần `preorder.manage`, trang cần xử lý cần `order.view`.
- Catalog export thêm `getProduct`, `listProducts`, `listBrands` qua `index.ts`. Trang kho lọc theo thương hiệu; trang đặt trước chọn sản phẩm đã xuất bản và biến thể của nó. Không feature nào gọi lại URL `/api/admin/products` tự viết.
- `preorderLabels.ts` (nhãn tình trạng nhập hàng, `variantLabel`) về `features/preorder/`, `stockLabels.ts` về `features/stock/`. `toDateTimeLocal` về `admin/src/shared/datetimeLocal.ts`, vì cả form đặt trước lẫn form voucher (ticket 06) cùng dùng. Bản trong web xóa ở ticket 08.
- Kiểu body:
  - Điều chỉnh tồn kho: kiểu lỏng, vì key của số lượng tính lúc chạy từ `ADJUSTMENT_INPUT`.
  - Phiếu nhập: kiểu draft có `quantity: number | null`, vì form để API trả lỗi theo dòng.
  - Đợt đặt trước: theo `PreorderCampaignUpdate` của shared.
- Sửa script chuyển đổi: thẻ đóng `</NuxtLink` bị Prettier tách dòng (`</NuxtLink\n>`), nên giờ script thay theo tên thẻ, không cần dấu `>`. Trang sổ xuất nhập đã sửa tay.
- Kiểm local: typecheck, lint, test xanh; `vite build` qua. Docker Desktop vẫn tắt, nên chạy Chromium (Playwright) với API giả lập:
  - 8/8 trang hiện đúng tiêu đề, không có lỗi JS. Trang chi tiết phiếu nhập và chi tiết đợt dùng bản ghi đúng schema.
  - Điều chỉnh kiểm kê gửi `{ variantId, reason: 'stocktake', expectedOnHand: 8, note, countedQuantity: 6 }` và hiện thông báo.
  - Phiếu nhập: lần bấm thứ nhất gọi `preview`, lần thứ hai ghi `{ supplierName, receivedOn, note, lines }` và hiện thông báo.
  - Chi tiết đợt: hiện biến thể, đơn, tình trạng nhập. Bấm sửa thì nạp sản phẩm qua catalog và hiện biến thể chưa có trong đợt. Đóng đợt gửi `POST …/close` và hiện thông báo.
  - Chưa thử với API thật: chia hàng về cho đơn đặt trước và hủy đơn không nhập được hàng.
