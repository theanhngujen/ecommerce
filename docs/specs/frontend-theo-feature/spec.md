# Spec: Frontend theo feature, admin là SPA riêng

**Status:** ready-for-agent

Quyết định ghi ở ADR 0019, chủ dự án chọn ngày 2026-11-28. Đây là refactor lớn: không đổi URL, không đổi hợp đồng HTTP, không đổi API, không có migration.

## Problem Statement

`web/app` xếp code theo loại file:
- `components/` có 19 component của khách xen với component dùng chung; `components/admin/` có 18 component quản trị.
- `utils/` có 23 file và `composables/` có 7 file thuộc đủ mọi miền, từ giỏ hàng, nhãn đơn hàng tới menu admin.
- 57 trong số 67 trang tự gọi API (`useAsyncData`, `adminFetch`) và tự parse response ngay trong trang.
- Admin (khoảng 12.700 dòng, 39 trang) và trang khách (khoảng 5.800 dòng) nằm chung một app Nuxt. Admin chỉ chạy ở trình duyệt (`ssr: false`).

Muốn sửa một chức năng thì phải lục ba bốn thư mục. Backend đã có khuôn module (ADR 0018), còn frontend thì chưa có khuôn nào.

## Solution

### Cấu trúc thư mục

```
web-kit/                         # @ecommerce/web-kit: code dùng chung cho web và admin
├── src/
│   ├── session/tokenSession.ts  # createTokenSession (ofetch + vue ref, không phụ thuộc Nuxt)
│   ├── errors/apiErrorMessage.ts
│   ├── format/                  # dates, catalogFormat, renderMarkdown
│   ├── labels/                  # orderLabels, supportLabels, commitmentKind
│   ├── components/              # SupportAttachments, SupportImagePicker, SupportLinesPicker
│   └── index.ts
└── tailwind-preset.ts           # màu, font, container: web và admin cùng dùng

web/                             # Nuxt: chỉ còn trang khách
├── app/                         # khung: app.vue, error.vue, layouts/default.vue, assets
├── layers/
│   ├── shared/app/              # useSeo, seo, pageError: chỉ dùng trong web
│   └── <feature>/
│       ├── nuxt.config.ts       # defineNuxtConfig({}); layer không khai gì thêm
│       └── app/
│           ├── pages/           # đường dẫn giữ nguyên như hiện tại
│           ├── components/
│           ├── composables/     # use<Việc>(): bọc useAsyncData + gọi api, trả dữ liệu đã parse
│           └── utils/           # <feature>Api.ts: hàm gọi API thuần; nhãn, tính toán riêng của feature
├── server/routes/               # robots.txt, sitemap.xml (giữ nguyên)
└── nuxt.config.ts

admin/                           # @ecommerce/admin: Vue 3 + Vite + vue-router, base `/admin/`
├── index.html
├── vite.config.ts               # base '/admin/'; dev proxy /api → API
├── src/
│   ├── main.ts
│   ├── App.vue
│   ├── app/
│   │   ├── router.ts            # gộp routes của mọi feature; đường dẫn giữ tiền tố /admin
│   │   ├── guard.ts             # thay middleware admin-auth
│   │   ├── AdminLayout.vue
│   │   ├── NotFoundPage.vue
│   │   └── home/                # trang tổng quan /admin: HomePage.vue + homeApi.ts
│   ├── shared/                  # useAdminSession (adminFetch), permissions, menu.ts (ADMIN_PAGE_PERMISSIONS),
│   │                            # component UI dùng chung trong admin
│   ├── assets/                  # main.css (tokens của web-kit + Tailwind), admin.css
│   └── features/<feature>/
│       ├── routes.ts            # RouteRecordRaw[]; meta.permission thay definePageMeta
│       ├── api.ts               # gọi /api/admin/..., parse bằng schema shared
│       ├── pages/               # <Tên>Page.vue
│       ├── components/
│       ├── composables/
│       └── index.ts             # export routes và phần feature khác được dùng
└── test/
```

### Bảng feature

Có 12 feature. Feature nào không có phần khách hoặc không có phần admin thì bỏ trống phía đó.

| Feature | Web (layer) | Admin (feature) |
|---|---|---|
| `catalog` | `index`, `san-pham/[slug]`, `danh-muc/[slug]`, `thuong-hieu/*`, `tim-kiem`; CategoryMenu, ProductCardGrid, ProductSearch, EvidencedCommitments | `products/*`, `brands`, `categories`, `attribute-schemas`, `commitment-types`, `bulk-images`, `import`; AttributeInput, ProductCommitments, ProductDocuments, ProductImages, ProductStatusBadge, PublicationPanel, SizeChartEditor, VariantMatrix; productDraft |
| `checkout` | `gio-hang`, `dat-mua`; CheckoutContactFields; useCart, cart, useShippingForm | `shipping-fees` |
| `voucher` | VoucherField, VoucherConflictBox; useVoucherCode, voucherReasons | `vouchers/*`; VoucherForm |
| `order` | `don-hang/[code]`, `tai-khoan/don-hang/[code]`; OrderView, AccountOrders; orderToken | `orders/*`; FulfillmentPanel, ExceptionsPanel, CancelPaidForm |
| `payment` | `thanh-toan-gia-lap` | `reconciliation`; ReconciliationPanel, RefundPanel |
| `preorder` | `dat-truoc/[variantId]` | `preorders/*`; PreorderCampaignForm |
| `stock` | không có | `stock/*` |
| `support` | `yeu-cau/[code]`, `tai-khoan/yeu-cau/[code]`; SupportRequests, SupportThread; supportClient | `support/*`, `return-windows`; SupportReturnPanel, SupportWarrantyPanel |
| `account` | `dang-ky`, `dang-nhap`, `quen-mat-khau`, `dat-lai-mat-khau`, `xac-minh-email`, `tai-khoan/index`; useCustomerSession | `login`, `staff`, `audit` |
| `content` | `trang/[slug]` | `pages/*`, `legal-info` |
| `report` | không có | `reports/*` (cả `reports.vue`); ReportExportButton, useReportPeriod |
| `chatbot` | ChatWidget; chat | `chatbot/*` |

Đặt ở `web-kit`: tokenSession, apiErrorMessage, dates, catalogFormat, renderMarkdown, orderLabels, supportLabels, commitmentKind, productType (PRODUCT_TYPE_LABELS, ticket 03), và ba component Support* mà cả hai phía cùng dùng. Các file chỉ admin dùng (preorderLabels, stockLabels, voucherLabels, auditLabels, contentPageKind) ở lại `web/app/utils` tới khi feature admin tương ứng được chuyển (ticket 03–07), rồi vào feature đó.

### Quy tắc

1. **Trang không gọi API.** Không có `$fetch`, `useAsyncData`, `adminFetch` hay `X.parse(...)` trong file trang. Trang gọi composable hoặc hàm `api` của feature mình.
2. **Ranh giới feature.** Admin: một feature chỉ import `features/<khác>/index.ts`, không import file bên trong; ESLint (`no-restricted-imports`) chặn điều này. Web: Nuxt auto-import mọi layer chung một không gian tên, nên tên export phải là duy nhất. Layer chỉ dùng component và composable của layer khác, không dùng hàm trong `utils/` của layer khác.
3. **Gọi API ở web khách:** SSR gọi qua `useAsyncData` với `apiBase` (giữ quy tắc hiện tại trong CODING_STANDARDS). Hàm trong `<feature>Api.ts` nhận base URL hoặc hàm fetch, nên test được mà không cần Nuxt.
4. **Quyền ở admin:** route khai `meta: { permission }`, guard trong `router.ts` kiểm tra quyền (giữ hành vi của middleware cũ: chưa đăng nhập thì thử refresh rồi mới về `/admin/login`; thiếu quyền thì về `/admin`). Link, nút và số liệu dẫn sang trang khác vẫn lọc bằng `canOpen` dựa trên `ADMIN_PAGE_PERMISSIONS`.
5. **Không đổi HTML khách nhận và không đổi giao diện admin.** Chuyển code giữ nguyên markup và class Tailwind.
6. **Comment tiếng Anh, ngắn** (quy ước của repo).

### Deploy và chạy local

- **Netlify (ADR 0011):** build command build cả `@ecommerce/web` lẫn `@ecommerce/admin`, rồi chép `admin/dist` vào `web/dist/admin`. Redirect `/admin/*` → `/admin/index.html` (200) đặt sau redirect `/api/*`. Header `cache-control: no-store` và `x-robots-tag: noindex, nofollow` cho `/admin/*` chuyển từ `routeRules` sang `[[headers]]`; riêng `/admin/assets/*` (file có hash) được phép cache.
- **Docker/Caddy:** thêm service `admin` (build tĩnh, phục vụ bằng `caddy file_server`). `Caddyfile` thêm `handle /admin*` → `admin:80`, đặt trước `handle` mặc định.
- **Dev:** `pnpm --filter @ecommerce/admin dev` chạy Vite với proxy `/api` sang API local, nên cookie vẫn cùng origin.
- **CI:** `pnpm typecheck`, `pnpm lint` và `pnpm test` (đều chạy theo `-r`) tự gồm admin và web-kit. Job unit test thêm `pnpm --filter @ecommerce/admin test`. Bước build cho E2E dựng thêm admin.

## Implementation Decisions

- Admin dựng trọn trên nhánh trong lúc web vẫn phục vụ `/admin` cũ. Chỉ ticket chuyển hẳn (08) mới đổi routing và xóa admin khỏi Nuxt, nên mọi commit trên nhánh vẫn chạy được.
- Admin dùng cùng phiên bản Vue, Tailwind 3, `lucide-vue-next` như web. Không thêm thư viện state (Pinia): session vẫn là biến cấp module như hiện tại.
- `useAdminSession` không gọi `navigateTo` nữa mà nhận `router`. Lỗi 401 vẫn đưa về `/admin/login`.
- `<title>` của admin đặt trong `router.afterEach` theo `meta.title`, nếu trang hiện có đặt tiêu đề.

## Testing Decisions

- Lưới an toàn là E2E (8 spec Playwright) và `scripts/smoke.ts`. URL không đổi nên không sửa test; ticket nào làm test đỏ thì sửa code, không sửa test.
- Vitest của web (`cart`, `chat`, `seo`) chuyển theo file nguồn: chỉ đổi đường dẫn import.
- Thêm unit test cho guard của admin (chưa đăng nhập, refresh thành công, thiếu quyền) và cho `canOpen`.
- Mỗi ticket chạy typecheck, lint, unit test; mở thử bằng trình duyệt những trang vừa chuyển. E2E đầy đủ chạy ở ticket 08 và trên CI.

## Out of Scope

- Đổi giao diện, đổi UX, thêm tính năng.
- Đổi API, đổi cookie, CORS.
- Store toàn cục (Pinia), thư viện data fetching (TanStack Query).
- Generator sinh feature (có thể làm sau nếu cần).
- Chuyển web khách sang SPA.

## Further Notes

- Thứ tự ticket: 01 web-kit → 02 khung admin → 03–07 chuyển các feature admin (song song được) → 08 chuyển hẳn → 09 khung layer + catalog → 10, 11 các layer còn lại và dọn dẹp.
- Sau khi xong: sửa mục "Web" trong `CODING_STANDARDS.md` (bỏ quy tắc `components/admin/`, thêm quy tắc layer/feature), `docs/deploy.md`, README.
