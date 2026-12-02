# Triển khai bản demo

Bản demo chạy ở bốn nơi: ADR 0011 cho API, DB và ảnh, ADR 0021 cho web.

- **Web:** chạy trên Cloudflare Workers, deploy bằng `pnpm deploy:web` từ máy.
- **API:** Render tự build lại khi push lên `main`. Hay không tự chạy, khi đó bấm "Manual deploy".
- **Lần đầu dựng:** chạy wizard `bash scripts/deploy-demo.sh`. Wizard mở từng trang, hỏi từng giá trị và ghi vào `.env.deploy` (file này không commit).

```
trình duyệt ──► Cloudflare Worker: web Nuxt (SSR) ── /api/* proxy ──► Render: API (api/Dockerfile) ──► Neon: Postgres (direct)
                 └─ /admin/*: SPA tĩnh (admin/dist)
                                                                     └──────────────────► Cloudflare R2: ảnh, chứng từ
cron-job.org ──► https://<api>.onrender.com/healthz mỗi 10 phút, để API không ngủ
```

Bản đang chạy: web ở `https://shop.ateliere.workers.dev`, API ở `https://atelier-demo-api.onrender.com`.

## Biến môi trường

| Nơi    | Biến                                                        | Giá trị                                                                       |
| ------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Worker | `NUXT_API_BASE`                                             | `https://<api>.onrender.com`: proxy `/api` và SSR gọi thẳng API               |
| Worker | `NUXT_PUBLIC_SITE_URL`                                      | `https://<worker>.<subdomain>.workers.dev`                                    |
| Render | `DATABASE_URL`                                              | Connection string **direct** của Neon (không có `-pooler`), `sslmode=require` |
| Render | `SITE_URL`                                                  | URL web (như `NUXT_PUBLIC_SITE_URL`): link trong email, trang VNPAY quay về   |
| Render | `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`   | Endpoint S3 và API token của Cloudflare R2                                    |
| Render | `R2_PUBLIC_BUCKET`, `R2_PRIVATE_BUCKET`, `MEDIA_PUBLIC_URL` | Tên hai bucket; URL công khai `https://pub-….r2.dev` của bucket public        |
| Render | `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`                       | Khóa sandbox VNPAY                                                            |
| Render | `BREVO_API_KEY`, `MAIL_FROM`                                | API key Brevo; người gửi đã xác minh trong Brevo, dạng `Atelier <email>`      |
| Render | `PROXY_SECRET`                                              | Bằng Worker secret `NUXT_PROXY_SECRET`; giá trị trong `.env.deploy`           |

Các biến cố định:

- **Của Worker:** nằm trong `web/wrangler.jsonc`, mục `vars`. Đổi xong thì deploy lại.
- **Của Render:** nằm trong `render.yaml`.
  - `JWT_SECRET`: Render tự sinh.
  - `TRUST_PROXY=5`, `MAIL_PROVIDER=brevo`, `STORAGE_PROVIDER=r2`, `VNPAY_ENV=sandbox`, `PAYMENT_SIMULATOR=allow`.

## Web trên Cloudflare Workers

```sh
pnpm --filter @ecommerce/web exec wrangler login   # lần đầu trên máy
pnpm deploy:web                                    # build web + admin rồi deploy
```

Những gì Worker làm:

- **`/api/*`:** `web/cloudflare/api-proxy.ts` chuyển sang `NUXT_API_BASE`, đặt `X-Forwarded-For` bằng IP thật của khách (lấy từ `CF-Connecting-IP`) và gửi kèm khóa `X-Proxy-Secret`. API chỉ tin `X-Forwarded-For` khi khóa khớp, nên ai gọi thẳng `onrender.com` không giả được IP.
- **Khóa proxy:** Worker secret `NUXT_PROXY_SECRET`, đặt bằng `pnpm --filter @ecommerce/web exec wrangler secret put NUXT_PROXY_SECRET`. Đặt cho Worker và deploy web **trước**, rồi mới đặt `PROXY_SECRET` (cùng giá trị) trên Render.
- **`/admin/*`:** file tĩnh do Workers assets trả. Đường dẫn của SPA thì `web/cloudflare/admin-fallback.ts` trả trang admin.
- **Cùng origin:** admin và `/api` dùng chung origin, nên refresh cookie của nhân viên vẫn chạy, không cần CORS.

Lần đầu, tài khoản Cloudflare phải có subdomain `workers.dev`: Workers & Pages → Subdomain.

**Tự deploy khi merge (tùy chọn):** vào Worker `shop` → Settings → Builds → nối repo GitHub, nhánh `main`. Điền:

- Build command: `node scripts/build-web-cloudflare.ts`
- Deploy command: `pnpm --filter @ecommerce/web exec wrangler deploy`
- Root directory: gốc repo

## Chủ shop và dữ liệu mẫu

Chạy từ máy, nhắm vào DB và site của bản deploy:

```sh
cd api
DATABASE_URL='<neon direct>' OWNER_EMAIL=... OWNER_PASSWORD='<≥12 ký tự>' OWNER_NAME='Chủ shop' pnpm seed:owner
cd ..
DEMO_SEED_BASE_URL=https://<web> OWNER_EMAIL=... OWNER_PASSWORD=... node scripts/demo-seed.ts
```

Mật khẩu demo ghi trong `scripts/demo-seed.ts` chỉ dùng cho máy local. Repo công khai, nên bản deploy phải có mật khẩu riêng.

## VNPAY sandbox

- **Trang quay về:** VNPAY đưa khách về `<SITE_URL>/don-hang/<mã>?ket-qua=1`. URL này đi theo từng đơn nên không phải khai.
- **IPN:** khai `https://<api>.onrender.com/api/payments/vnpay/ipn` với VNPAY, nếu trang merchant sandbox có mục đó. Không khai thì trang quay về vẫn ghi nhận được (`docs/vnpay.md`).

## Vận hành

- **Xem log của API:** dashboard Render.
- **Xem log của web:** dashboard Cloudflare → Worker → Logs, hoặc `pnpm --filter @ecommerce/web exec wrangler tail`. Log có CPU time của từng request.
- **Email:** gửi thật qua Brevo (ADR 0020).
  - Thư gửi lỗi thì log Render có dòng `Brevo trả …`.
  - Trang Transactional → Logs của Brevo cho biết thư đã tới đâu.
- **Deploy lại:**
  - Web: `pnpm deploy:web`.
  - API: push lên `main`, hoặc bấm "Manual deploy" trên Render.
  - Migration chạy mỗi lần API khởi động. Nếu không có migration mới thì nó không làm gì.

## Giới hạn

- **Render Free:**
  - Ngủ sau 15 phút nếu ping ngừng, mất khoảng 1 phút để bật lại. Trong lúc đó job hủy đơn và email bị dừng.
  - Có thể khởi động lại service bất kỳ lúc nào.
- **Workers Free:**
  - 100.000 request mỗi ngày.
  - 10 ms CPU mỗi request. SSR dùng 11–44 ms (ADR 0021). Nếu khách gặp lỗi 1102 thì lên Workers Paid (5 USD/tháng).
- **Neon:** 100 CU-giờ mỗi tháng.
- **Brevo Free:** 300 thư mỗi ngày.
- **Không bán thật:** thanh toán là sandbox. Bán thật thì theo kế hoạch VPS hoặc lên gói trả phí.
