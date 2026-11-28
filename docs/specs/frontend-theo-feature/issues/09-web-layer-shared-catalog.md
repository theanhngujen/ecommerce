# 09: Web: layer `shared` và layer mẫu `catalog`

**What to build:**
- Chốt khuôn layer cho web khách bằng layer `catalog`, trang đọc nhiều nhất.

**Blocked by:** 08

**Status:** resolved

- [x] `web/layers/shared/`: useSeo, seo, pageError.
- [x] `web/layers/catalog/`: trang `index`, `san-pham/[slug]`, `danh-muc/[slug]`, `thuong-hieu/index`, `thuong-hieu/[slug]`, `tim-kiem`; CategoryMenu, ProductCardGrid, ProductSearch, EvidencedCommitments (productType đã ở web-kit từ ticket 03).
- [x] `utils/catalogApi.ts`: hàm gọi API thuần, nhận base URL. `composables/`: `useProductPage(slug)`, `useCategoryPage(...)`… bọc `useAsyncData` (giữ nguyên key) và trả dữ liệu đã parse. Trang không gọi `useAsyncData` trực tiếp.
- [x] `routeRules` SWR cho `/san-pham/**`, `/danh-muc/**` vẫn chạy (cấu hình ở `web/nuxt.config.ts`).
- [x] Test `seo.test.ts` đổi import. Thêm test cho `catalogApi` nếu có logic đáng kiểm.
- [x] `pnpm smoke` xanh: HTML không đổi.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-28):**
- Khuôn một layer: `web/layers/<feature>/nuxt.config.ts` (chỉ `defineNuxtConfig({})`) và `app/` gồm `pages/`, `components/`, `composables/`, `utils/`. Nuxt 4 tự nhận `layers/*`, không phải khai trong `web/nuxt.config.ts`. Mọi file chuyển bằng `git mv`.
- `utils/catalogApi.ts`:
  - `catalogApi(fetch)` nhận một hàm fetch đã biết base URL, trả về các hàm `product`, `category`, `brand`, `brands`, `search`, `menu`; response parse bằng schema shared.
  - Nhận hàm fetch (không nhận base URL) để test được mà không cần Nuxt.
- `composables/useCatalog.ts`:
  - `useProduct`, `useCategory`, `useBrand`, `useBrands(key)`, `useNewestProducts`, `useProductSearch(key, query)`, `useSiteMenu`, bọc `useAsyncData` trên `catalogApi` với base URL `apiBase`.
  - Key giữ đúng như cũ (`product-<slug>`, `category-<slug>`, `brand-<slug>`, `brands`, `home-brands`, `home-latest`, `products-…`, `site-menu`), nên payload SSR và cache không đổi.
  - `$fetch` được ép về kiểu hàm thường, như `supportClient` đã làm, vì kiểu route của Nitro đệ quy quá sâu với đường dẫn ghép.
- Trang và `ProductSearch` không còn gọi `useAsyncData` hay `$fetch`.
- Menu danh mục trong `layouts/default.vue` cũng chuyển sang `useSiteMenu()`. Chân trang (`site-footer`: pháp lý và danh sách trang) thuộc content, để lại tới ticket 11.
- Cấu hình:
  - `web/tailwind.config.ts` thêm `./layers/*/app/**/*.{vue,ts}` vào `content`. Đã kiểm 8 class chỉ có trong layer đều vào CSS build.
  - ESLint tắt `vue/multi-word-component-names` cho `web/layers/*/app/pages/**`, như với `web/app/pages`.
- Test:
  - `seo.test.ts` đổi đường dẫn import.
  - `catalogApi.test.ts` (4 test): mã hóa slug, truyền bộ lọc làm query, menu chỉ giữ loại hàng có danh mục, body sai schema thì báo lỗi.
- Kiểm local:
  - Test web 22/22; typecheck, lint xanh; `nuxt build` qua.
  - `pnpm smoke` 35/35, nên HTML các trang khách vẫn đạt mọi kiểm tra.
  - `pnpm e2e` 14/14 (luồng mua hàng đi qua trang sản phẩm và tìm kiếm).
