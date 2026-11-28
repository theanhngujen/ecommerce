# 03: Admin feature `catalog`

**What to build:**
- Chuyển các trang danh mục sản phẩm sang `admin/src/features/catalog/`.

**Blocked by:** 02

**Status:** needs-triage

- [ ] Trang: `products/index`, `products/[id]`, `brands`, `categories`, `attribute-schemas`, `commitment-types`, `bulk-images`, `import`.
- [ ] Component: AttributeInput, ProductCommitments, ProductDocuments, ProductImages, ProductStatusBadge, PublicationPanel, SizeChartEditor, VariantMatrix. Util: productDraft (và productType nếu admin dùng).
- [ ] Mọi lệnh gọi `/api/admin/...` của các trang này nằm trong `features/catalog/api.ts`, parse bằng schema shared; trang không gọi `adminFetch`.
- [ ] Markup và class giữ nguyên. `NuxtLink` → `RouterLink`, `definePageMeta` → `meta` trong `routes.ts`.
- [ ] Mở thử từng trang trong dev: danh sách, sửa, upload ảnh, import.

Spec: `docs/specs/frontend-theo-feature/spec.md`.
