# 01: Gói dùng chung `web-kit`

**What to build:**
- Tạo gói `@ecommerce/web-kit` để web và admin sau này cùng import, thay cho việc chép code hai nơi.

**Blocked by:** không có

**Status:** resolved

- [x] Workspace `web-kit/` (thêm vào `pnpm-workspace.yaml`), có `package.json`, `tsconfig`, script `typecheck`/`test`. Phụ thuộc `vue`, `ofetch`, `@ecommerce/shared`.
- [x] Chuyển vào: `tokenSession` (dùng `ofetch` thay `$fetch` global, import `ref` tường minh), `apiErrorMessage`, `dates`, `catalogFormat`, `renderMarkdown`, các file `*Labels`, `contentPageKind`, `commitmentKind`, cùng `SupportAttachments`, `SupportImagePicker`, `SupportLinesPicker`.
- [x] `tailwind-preset.ts` lấy phần `theme` của `web/tailwind.config.ts`; web dùng preset này.
- [x] Web import từ `@ecommerce/web-kit`, xóa file cũ. Nuxt auto-import không còn thấy các hàm này, nên phải thêm import tường minh (hoặc khai `imports.presets` cho web-kit, chọn cách nào ít sửa hơn và ghi lại).
- [x] File nào chỉ một phía dùng thì giữ lại ở web, ghi lại vào spec.
- [ ] Typecheck, lint, test web xanh; HTML trang khách không đổi (`pnpm smoke`). Phần smoke chưa chạy, xem bên dưới.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Quyết định khi triển khai (2026-11-28):**
- Web vẫn auto-import code của web-kit: `imports.dirs` và `components.dirs` trong `web/nuxt.config.ts` trỏ vào `web-kit/src/*`. Không file nào của web phải sửa import. Admin sẽ import tường minh từ `@ecommerce/web-kit`.
- Bên trong web-kit, code import tường minh (`vue`, `ofetch`, file cùng gói). ESLint bật `no-undef` với globals trình duyệt cho `web-kit/src`; luật a11y của form áp cho cả file `.vue` của web-kit.
- `tokenSession` gọi `ofetch` thay `$fetch` của Nuxt. Trên trình duyệt hai cái như nhau (baseURL `/`), và session chỉ chạy ở trình duyệt. `useCustomerSession.optionalAuthFetch` ép kiểu option khi gọi `$fetch` của Nuxt cho nhánh khách chưa đăng nhập.
- Ở lại web vì chỉ admin dùng: preorderLabels, stockLabels, voucherLabels, auditLabels, contentPageKind (đã ghi vào spec).
- Tailwind: `web-kit/tailwind-preset.ts` giữ theme; `web/tailwind.config.ts` dùng preset và thêm `../web-kit/src/**` vào `content`. Đã kiểm: `w-56` và `w-44`, hai class chỉ có trong web-kit, vẫn vào CSS build.
- `markdown-it` chuyển từ dependency của web sang web-kit. `web/Dockerfile` chép thêm `web-kit`. CI chạy test web-kit cùng test web.
- Test: `web-kit/test/webKit.test.ts` (thông báo lỗi API, định dạng tiền, ngày, thuộc tính biến thể). Test import từng file, vì `index.ts` export cả file `.vue`.
- Kiểm local: typecheck, lint, test (web, web-kit) xanh; `nuxt build` qua. `pnpm smoke` chưa chạy được vì Docker Desktop không chạy; CI sẽ chạy.
