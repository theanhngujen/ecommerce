# 01: Gói dùng chung `web-kit`

**What to build:**
- Tạo gói `@ecommerce/web-kit` để web và admin sau này cùng import, thay cho việc chép code hai nơi.

**Blocked by:** không có

**Status:** needs-triage

- [ ] Workspace `web-kit/` (thêm vào `pnpm-workspace.yaml`), có `package.json`, `tsconfig`, script `typecheck`/`test`. Phụ thuộc `vue`, `ofetch`, `@ecommerce/shared`.
- [ ] Chuyển vào: `tokenSession` (dùng `ofetch` thay `$fetch` global, import `ref` tường minh), `apiErrorMessage`, `dates`, `catalogFormat`, `renderMarkdown`, các file `*Labels`, `contentPageKind`, `commitmentKind`, cùng `SupportAttachments`, `SupportImagePicker`, `SupportLinesPicker`.
- [ ] `tailwind-preset.ts` lấy phần `theme` của `web/tailwind.config.ts`; web dùng preset này.
- [ ] Web import từ `@ecommerce/web-kit`, xóa file cũ. Nuxt auto-import không còn thấy các hàm này, nên phải thêm import tường minh (hoặc khai `imports.presets` cho web-kit, chọn cách nào ít sửa hơn và ghi lại).
- [ ] File nào chỉ một phía dùng thì giữ lại ở web, ghi lại vào spec.
- [ ] Typecheck, lint, test web xanh; HTML trang khách không đổi (`pnpm smoke`).

Spec: `docs/specs/frontend-theo-feature/spec.md`.
