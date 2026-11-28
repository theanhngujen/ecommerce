# Frontend tổ chức theo feature, trang quản trị là SPA Vue 3 riêng

Frontend chuyển sang tổ chức theo feature. Code xếp theo miền nghiệp vụ, không xếp theo loại file. Trang quản trị (`/admin/**`) tách khỏi Nuxt, thành project Vue 3 + Vite riêng ở `admin/` trong cùng monorepo. Chủ dự án chọn hướng này ngày 2026-11-28, sau đợt refactor backend theo module (ADR 0018). Lý do cũng như bên backend: có một khuôn đồng nhất, để người mới biết file của một chức năng nằm ở đâu.

- **Web khách (Nuxt) dùng Nuxt Layers:** mỗi feature là một layer trong `web/layers/<feature>/`, chứa đủ pages, components, composables và utils của mình. Nuxt 4 tự nhận thư mục `layers/`. `web/app/` chỉ còn phần khung: `app.vue`, `error.vue`, layout và assets.
- **Admin là SPA Vue 3 riêng:** `/admin/**` vốn đã chạy `ssr: false` và chỉ dùng rất ít API của Nuxt (`NuxtLink`, `definePageMeta`, `navigateTo`, `useRoute`), nên không cần Nuxt. Tách ra thì bundle khách nhẹ hơn và hai phía không bị trộn component. Mỗi feature của admin nằm trong `admin/src/features/<feature>/`.
- **Admin vẫn ở cùng origin với `/api`, trong đường dẫn `/admin/`:** refresh cookie của nhân viên là host-only, `SameSite=Strict`, path `/api/admin/auth` (ADR 0001). Phục vụ admin ở chính URL cũ thì không phải sửa API và không cần CORS. Trên demo, admin build cùng lượt với web và được chép vào `web/dist/admin` (ADR 0011). Ở local, Caddy chuyển `/admin*` sang service `admin`.
- **Trang không gọi API trực tiếp:** lệnh gọi API và việc parse bằng schema shared nằm trong `api.ts` hoặc composable của feature; trang chỉ lo hiển thị.
- **Ranh giới feature:** một feature chỉ dùng phần mà feature khác export ra ngoài. Code dùng chung cho cả web lẫn admin (token session, thông báo lỗi API, định dạng ngày, nhãn trạng thái, preset Tailwind, các component chọn ảnh/dòng hàng của yêu cầu hỗ trợ) chuyển vào gói `web-kit`.

## Considered Options

- **`web/app/features/*`, trang vẫn ở `app/pages`:** không cần layer, nhưng trang của một feature vẫn nằm ngoài thư mục feature đó. Không chọn.
- **Giữ admin trong Nuxt:** ít việc hơn, nhưng chủ dự án muốn admin là một project riêng. Không chọn.
- **Admin ở domain hoặc site Netlify riêng:** được tách hẳn, nhưng phải tạo thêm site và proxy `/api` riêng, và cookie bị gắn vào host khác. Không chọn, vì phục vụ ở cùng origin đã đủ.

## Consequences

- Phải viết lại toàn bộ khoảng 12.700 dòng của admin cho Vue Router thuần: import tường minh thay cho auto-import, `RouterLink` thay `NuxtLink`, `meta.permission` trong route thay `definePageMeta`.
- URL không đổi, nên bộ E2E và `scripts/smoke.ts` là lưới an toàn: không sửa test trong suốt quá trình chuyển.
- Build và deploy thêm một bước (build admin rồi chép vào `web/dist/admin`). Docker có thêm service `admin`.
- Nuxt auto-import mọi export trong `utils/` và `composables/` của mọi layer vào chung một không gian tên, nên ranh giới feature ở web chỉ giữ được bằng quy ước và tên phải là duy nhất. Ranh giới ở admin thì được ESLint chặn.
