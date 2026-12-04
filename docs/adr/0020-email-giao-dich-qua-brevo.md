# Transactional email is sent through Brevo

The demo (ADR 0011) ran with `MAIL_PROVIDER=log`: verification, password reset and order emails were only written to the Render log, so customers who signed up never received the verification link. Since 2026-11-29 the demo sends real email through **Brevo** (`BrevoMailer` in `api/src/core/adapters/mailer.ts`, `MAIL_PROVIDER=brevo`). Local runs still default to `log`. `ResendMailer` is kept for when there is a custom domain.

Why Brevo:

- **Render Free blocks outbound SMTP** (ports 25, 465, 587). So sending through Gmail SMTP or anyone's SMTP is impossible; an HTTP API is required.
- **Resend needs a custom domain** to send to arbitrary addresses. Without one, the sender `onboarding@resend.dev` can only send to the Resend account owner's email. The demo only has a `netlify.app` subdomain.
- **Brevo only needs one verified sender address** (click the link in the email Brevo sends to that address), no domain. The free plan sends 300 emails/day, called with `POST https://api.brevo.com/v3/smtp/email` and an `api-key` header.

## Trial

2026-12-01, a one-off script called the API with a real key, with a Gmail sender verified in Brevo, sending to that same address: Brevo returned `201` with a `messageId`. The only manual steps were signing up, clicking the sender verification link and creating an API key; no approval to wait for.

That trial proved nothing: `MAIL_FROM` was then written as `Atelier email@gmail.com` (without `< >`), so the script sent to a wrongly joined address. On the demo, Brevo returned `400 valid sender email required` for the first verification email. Since then `parseSender` accepts the form with or without `< >` and with quotes, because the dashboard value is typed by hand. Brevo's `201` only means the request was accepted; the trial is done only when the email shows up in the inbox.

The first deploy revealed a trap: setting `MAIL_PROVIDER=brevo` on Render before this code reached `main` stopped the API from starting ("Thiếu MAIL_PROVIDER hợp lệ", missing a valid MAIL_PROVIDER). Merge and deploy the code first, then change the variable.

## Considered Options

- **Resend (code already exists):** no code changes, but without a domain it can only send to the account owner.
- **Gmail SMTP with an app password:** sends to any address, but Render Free blocks SMTP.
- **Mailjet:** like Brevo (sender verification, HTTP API), but the free plan is only 200 emails/day.
- **Keep `log` and read links in the Render log:** real customers cannot verify their email.

## Consequences

- The sender is a Gmail address, not the shop's domain. Brevo does not sign DKIM on behalf of `gmail.com`, so emails may land in Spam or be rejected by Gmail under `gmail.com`'s DMARC. Once there is a custom domain, verify it in Brevo, or move back to Resend.
- 300 emails/day is enough for the demo. Over the quota Brevo returns an error, and the email job retries and then gives up.
- `BREVO_API_KEY` and `MAIL_FROM` are set by hand on the Render dashboard (`sync: false`). `MAIL_PROVIDER` in `render.yaml` does not change on an existing service by itself, so it too must be edited by hand.
