# Email giao dịch gửi qua Brevo

Bản demo (ADR 0011) chạy `MAIL_PROVIDER=log`: thư xác minh, quên mật khẩu, đơn hàng chỉ được ghi vào log Render, nên khách đăng ký không nhận được link xác minh. Từ 2026-11-29 bản demo gửi thư thật qua **Brevo** (`BrevoMailer` trong `api/src/core/adapters/mailer.ts`, `MAIL_PROVIDER=brevo`). Local vẫn mặc định `log`. `ResendMailer` giữ lại cho lúc có domain riêng.

Lý do chọn Brevo:

- **Render Free chặn SMTP ra ngoài** (cổng 25, 465, 587). Vì vậy không gửi qua Gmail SMTP hay SMTP của bên nào được, phải gọi HTTP API.
- **Resend cần domain riêng** mới gửi được tới địa chỉ bất kỳ. Không có domain thì người gửi `onboarding@resend.dev` chỉ gửi được tới email chủ tài khoản Resend. Bản demo chỉ có subdomain `netlify.app`.
- **Brevo chỉ cần xác minh một địa chỉ người gửi** (bấm link trong thư Brevo gửi tới địa chỉ đó), không cần domain. Gói miễn phí gửi 300 thư/ngày, gọi bằng `POST https://api.brevo.com/v3/smtp/email` với header `api-key`.

## Bản thử

2026-12-01, script dùng một lần gọi API với key thật, người gửi là một Gmail đã xác minh trong Brevo, gửi về chính địa chỉ đó: Brevo trả `201` kèm `messageId`. Các bước làm tay chỉ có đăng ký tài khoản, bấm link xác minh người gửi và tạo API key; không phải chờ ai duyệt.

Bản thử đó không chứng minh được gì: `MAIL_FROM` khi ấy viết `Atelier email@gmail.com` (không có `< >`), nên script gửi tới một địa chỉ ghép sai. Trên demo, Brevo trả `400 valid sender email required` cho thư xác minh đầu tiên. Từ đó `parseSender` nhận cả dạng có hay không có `< >` và có dấu nháy, vì giá trị trên dashboard là gõ tay. `201` của Brevo chỉ nghĩa là đã nhận yêu cầu; phải thấy thư trong hộp thư mới tính là thử xong.

Lần deploy đầu cho thấy một bẫy: đặt `MAIL_PROVIDER=brevo` trên Render trước khi code này lên `main` thì API không khởi động được ("Thiếu MAIL_PROVIDER hợp lệ"). Phải merge và deploy code trước, rồi mới đổi biến.

## Considered Options

- **Resend (đã có code):** không phải sửa code, nhưng chưa có domain thì chỉ gửi được cho chính chủ tài khoản.
- **Gmail SMTP với app password:** gửi được tới mọi địa chỉ, nhưng Render Free chặn SMTP.
- **Mailjet:** giống Brevo (xác minh người gửi, HTTP API), nhưng gói miễn phí chỉ 200 thư/ngày.
- **Giữ `log`, đọc link trong log Render:** khách thật không xác minh được email.

## Consequences

- Người gửi là địa chỉ Gmail, không phải domain của cửa hàng. Brevo không ký DKIM thay cho `gmail.com`, nên thư có thể vào Spam hoặc bị Gmail từ chối theo DMARC của `gmail.com`. Khi có domain riêng thì xác minh domain đó trong Brevo, hoặc chuyển về Resend.
- 300 thư/ngày đủ cho demo. Vượt hạn mức thì Brevo trả lỗi, job email thử lại rồi bỏ.
- `BREVO_API_KEY` và `MAIL_FROM` đặt tay trên dashboard Render (`sync: false`). `MAIL_PROVIDER` trong `render.yaml` không tự đổi trên service đã có, nên cũng phải sửa tay.
