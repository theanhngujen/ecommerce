# 03: Admin feature `catalog`

**What to build:**
- Chuyển các trang danh mục sản phẩm sang `admin/src/features/catalog/`.

**Blocked by:** 02

**Status:** resolved

- [x] Trang: `products/index`, `products/[id]`, `brands`, `categories`, `attribute-schemas`, `commitment-types`, `bulk-images`, `import`.
- [x] Component: AttributeInput, ProductCommitments, ProductDocuments, ProductImages, ProductStatusBadge, PublicationPanel, SizeChartEditor, VariantMatrix. Util: productDraft (và productType nếu admin dùng).
- [x] Mọi lệnh gọi `/api/admin/...` của các trang này nằm trong `features/catalog/api.ts`, parse bằng schema shared; trang không gọi `adminFetch`.
- [x] Markup và class giữ nguyên. `NuxtLink` → `RouterLink`, `definePageMeta` → `meta` trong `routes.ts`.
- [ ] Mở thử từng trang trong dev: danh sách, sửa, upload ảnh, import. Đã chạy với API giả lập; chưa chạy với API thật, xem bên dưới.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-28):**
- Phần lặp lại làm bằng script (`NuxtLink` → `RouterLink`, `<AdminX>` → `<X>` kèm import, bỏ `definePageMeta`, thêm import tường minh cho Vue, vue-router, web-kit, session và file trong feature). Phần tách API thì sửa tay từng chỗ. Markup, class và `data-testid` không đổi.
- Tên file trang: `<Tên>Page.vue` (`ProductsPage`, `ProductDetailPage`, `BrandsPage`, …). `routes.ts` giữ đúng quyền cũ (`['catalog.edit', 'price.edit']` cho sản phẩm, `commitment.edit`, `media.upload`, còn lại `catalog.edit`).
- `api.ts`: một hàm cho mỗi lệnh gọi, response parse bằng schema shared, body tạo FormData nằm trong api. Body nào khớp schema request của shared thì đặt kiểu bằng `z.input<…>` (thương hiệu, danh mục, loại cam kết, cam kết, ảnh, schema thuộc tính). Draft của trình sửa sản phẩm và biến thể có giá trị `null` hoặc trường thừa, nên để kiểu lỏng (`Record<string, unknown>`); API vẫn validate và trả lỗi theo trường như trước. Admin thêm dependency `zod` (chỉ dùng kiểu).
- `PRODUCT_TYPE_LABELS` (`productType.ts`) trang khách cũng dùng (menu, tìm kiếm, trang sản phẩm), nên chuyển vào `web-kit/src/labels/`. Web vẫn auto-import nó như trước. `productDraft.ts` chỉ admin dùng: chép vào `features/catalog/` (gộp luôn `PRODUCT_STATUS_LABELS` của ticket 02); bản trong web xóa ở ticket 08.
- `App.vue` thêm hai việc để chạy giống `NuxtPage`:
  - Bọc trang trong `<Suspense>`, vì các trang `await` ngay trong `<script setup>`. Đặt `key = route.path`, để khi chỉ đổi param (`/admin/products/1` → `/2`) thì trang dựng lại.
  - `onErrorCaptured`: lỗi lúc tải trang (sản phẩm không tồn tại, mất kết nối API) hiện thông báo "Không tải được trang: …" trong layout, đổi trang thì xóa. Nuxt trước đây hiện trang lỗi; nếu không có chỗ bắt này, SPA để trống cả trang.
- Alias `@` đổi thành `'/src'` (đường dẫn tính từ root) trong `vite.config.ts` và `vitest.config.ts`. Đường dẫn tuyệt đối cho ra ký tự ổ đĩa `d:` viết thường, khác `D:` của root, nên Vite phục vụ file qua `/@fs/...`. Cùng một module khi đó có thể bị nạp hai lần, ví dụ session có hai bản. Đã kiểm tra lại: file được phục vụ qua `/src/...`.
- Kiểm local: typecheck, lint, test (web 18, web-kit 3, admin 8) xanh; `vite build` và `nuxt build` qua. Docker Desktop vẫn tắt, nên mở trang bằng Chromium (Playwright) với API giả lập:
  - 7 trang danh sách (sản phẩm, thương hiệu, danh mục, schema thuộc tính, loại cam kết, ảnh hàng loạt, import) hiện đúng tiêu đề, không có lỗi JS.
  - Trang sửa sản phẩm qua 15/15 bước: đủ các khối (thông tin, biến thể, ảnh, chứng từ, cam kết, xuất bản, chính sách); lưu sản phẩm, lưu biến thể, xuất bản đều gửi đúng request và body, có thông báo và badge cập nhật.
  - Luồng đăng nhập của ticket 02 vẫn 18/18.
  - Chưa thử upload file thật và chưa thử với API thật.
