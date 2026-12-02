# Web demo chạy trên Cloudflare Workers thay cho Netlify

Thay phần web của ADR 0011. Từ 2026-12-02, web Nuxt, admin SPA (ADR 0019) và proxy `/api` chạy trên một Cloudflare Worker gói Free, tên `shop`, ở địa chỉ `https://shop.ateliere.workers.dev`. Các phần khác giữ nguyên: API ở Render, Postgres ở Neon, ảnh ở R2.

Lý do bỏ Netlify:

- Netlify Free hết credit từ 2026-11-23 và dừng deploy production, nên các bản sửa web (PR #17, admin SPA của PR #33) không lên được.
- Người dùng đã có tài khoản Cloudflare cho R2.
- Người dùng chưa có tên miền, nên dùng subdomain `workers.dev`.

## Cách chạy

- **Build:** `node scripts/build-web-cloudflare.ts` build Nuxt với `NITRO_PRESET=cloudflare_module`, rồi chép `admin/dist` vào `web/.output/public/admin`. `pnpm deploy:web` build xong thì chạy luôn `wrangler deploy`, cấu hình đọc từ `web/wrangler.jsonc`.
- **Proxy `/api`:** `web/cloudflare/api-proxy.ts` chuyển request sang `NUXT_API_BASE`. Web và API vẫn cùng origin như sau Caddy, nên cookie refresh (host-only, `SameSite=Strict`) chạy mà không cần CORS.
- **IP khách:** proxy **ghi đè** `X-Forwarded-For` bằng `CF-Connecting-IP`. Header này do Cloudflare đặt, khách không giả được.
- **Admin:** file tĩnh dưới `/admin` do Workers assets trả thẳng. Đường dẫn nào không có file (route của SPA) thì `web/cloudflare/admin-fallback.ts` trả `/admin/`, với `no-store` và `noindex`. File thiếu dưới `/admin/assets/` trả 404.
- **Chỉ bật trên Cloudflare:** hai handler trên chỉ đăng ký khi build cho Cloudflare. Local vẫn chạy Caddy như cũ.

## Bản thử 2026-12-01

Thử trước bằng `wrangler dev` trên máy, rồi deploy thật song song với Netlify. Đo bằng curl, `wrangler tail` và truy vấn chỉ đọc vào Neon. Người dùng tự thử trên trình duyệt: đăng nhập khách và admin, tải lại trang, đặt đơn.

| Kiểm tra                                                        | Kết quả                                                                                           |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| SSR trang chủ, sản phẩm, danh mục, tìm kiếm, đăng nhập, sitemap | 200, 0,2–1 giây khi API thức                                                                      |
| Admin `/admin/`, `/admin/login`, `/admin/orders/...`            | 200, `no-store`                                                                                   |
| Proxy `/api`, GET và POST kèm body, header `x-client`           | Chạy, lỗi đăng nhập trả đúng 401                                                                  |
| CPU mỗi request                                                 | Khi nóng: 11–44 ms. Khi isolate mới khởi động: tới 190 ms. Lấy từ cache: 2 ms. 34/34 request `ok` |
| Bundle                                                          | Khoảng 355 KB gzip, giới hạn gói Free là 3 MB                                                     |

**Lỗi tìm thấy khi thử.** Bản đầu dùng `routeRules` với `proxy`. Nó chuyển nguyên `X-Forwarded-For` khách tự gửi, nên khi gửi kèm `203.0.113.7`, API ghi IP giả đó vào rate limit. Request bình thường thì không ra IP của khách. Đã kiểm bằng cách băm `login:ip:customer:<ip>` rồi so với `rate_limit_bucket`. Sau khi ghi đè header, cả request thường lẫn request có IP giả đều được tính vào đúng IPv6 thật của người thử.

## Considered Options

- **Giữ Netlify:** phải chờ chu kỳ credit sau, hoặc trả tiền.
- **Cloudflare Pages:** chạy cùng runtime Workers. Cloudflare khuyên dùng Workers cho dự án mới.
- **Workers Paid (5 USD/tháng):** CPU tới 30 giây mỗi request. Người dùng chọn gói Free.
- **Chuyển cả API lên Workers:** phải viết lại `pg-boss` bằng Cron Triggers/Queues. Sửa quá lớn.

## Consequences

- **CPU vượt mức gói Free.** Gói Free cho 10 ms CPU mỗi request, SSR dùng nhiều hơn. Cloudflare hiện vẫn cho chạy, nhưng khi bị siết thì khách thấy lỗi 1102. Nếu lỗi này xuất hiện thì lên gói Paid; không phải sửa code.
- **`TRUST_PROXY=5` vẫn đúng cho đường đi qua Worker.** Worker chỉ ghi một IP vào `X-Forwarded-For`, nên chuỗi ngắn hơn 5 tầng và Express lấy địa chỉ trái nhất, chính là IP Worker vừa ghi. Với lưu lượng qua Worker, mọi giá trị bằng hoặc lớn hơn số tầng thật đều cho ra đúng IP.
- **Khóa giữa Worker và API (2026-12-02):** trước đó, ai gọi thẳng `atelier-demo-api.onrender.com` thì chuỗi proxy ngắn hơn 5 tầng, nên giả được IP và lách rate limit theo IP. Nay Worker gửi kèm `X-Proxy-Secret` (Worker secret `NUXT_PROXY_SECRET`), và API chỉ đọc `X-Forwarded-For` khi khóa khớp (`PROXY_SECRET`, `api/src/core/middleware/proxy-secret.ts`). Không có khóa thì header bị bỏ, `req.ip` là địa chỉ kết nối, nên mọi người gọi thẳng dùng chung một IP. Request SSR của Worker không mang khóa nhưng không đụng route nào có rate limit theo IP. Thứ tự bật: đặt khóa cho Worker và deploy web trước, rồi mới đặt `PROXY_SECRET` trên Render; làm ngược lại thì mọi khách bị tính chung một IP.
- **Deploy:** chạy tay bằng `pnpm deploy:web`. Muốn tự deploy khi merge vào `main` thì nối repo trong mục Builds của Worker (`docs/deploy.md`).
- **Cache:** cache SWR 60 giây của Nuxt chỉ nằm trong bộ nhớ từng isolate, nên mất khi isolate được thay mới.
- **Đổi tên miền:** chỉ cần sửa `NUXT_PUBLIC_SITE_URL` trong `web/wrangler.jsonc` và `SITE_URL` trên Render.
