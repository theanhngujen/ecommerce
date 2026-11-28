# 09: Web: layer `shared` và layer mẫu `catalog`

**What to build:**
- Chốt khuôn layer cho web khách bằng layer `catalog`, trang đọc nhiều nhất.

**Blocked by:** 08

**Status:** needs-triage

- [ ] `web/layers/shared/`: useSeo, seo, pageError.
- [ ] `web/layers/catalog/`: trang `index`, `san-pham/[slug]`, `danh-muc/[slug]`, `thuong-hieu/index`, `thuong-hieu/[slug]`, `tim-kiem`; CategoryMenu, ProductCardGrid, ProductSearch, EvidencedCommitments (productType đã ở web-kit từ ticket 03).
- [ ] `utils/catalogApi.ts`: hàm gọi API thuần, nhận base URL. `composables/`: `useProductPage(slug)`, `useCategoryPage(...)`… bọc `useAsyncData` (giữ nguyên key) và trả dữ liệu đã parse. Trang không gọi `useAsyncData` trực tiếp.
- [ ] `routeRules` SWR cho `/san-pham/**`, `/danh-muc/**` vẫn chạy (cấu hình ở `web/nuxt.config.ts`).
- [ ] Test `seo.test.ts` đổi import. Thêm test cho `catalogApi` nếu có logic đáng kiểm.
- [ ] `pnpm smoke` xanh: HTML không đổi.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
