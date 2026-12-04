# 05: Customer sign-up, sign-in, email verification

**What to build:**
- Customers sign up with email and password, with a required tick consenting to the personal data processing policy. The system records which policy version the customer consented to and when.
- After signing up, the customer gets a verification email. Not yet verifying does not stop the customer using the account.
- Customers sign in and keep the session on their phone for up to 30 days, and can sign out.
- Customer tokens never reach the admin API.

This ticket reuses ticket 02's authentication core for the customer domain. It also builds the mailer interface: production sends through a transactional email provider, tests record in memory, and emails are sent through a pg-boss job.

**Blocked by:** 02 (Staff sign-in and JWT sessions), 04 (Versioned content pages and the legal footer)

**Status:** resolved

- [x] A `customer` table separate from `staff`. Customer access tokens have the customer audience. Refresh tokens live 30 days, with rotation and whole-family revocation, supporting both the web and mobile channels like ticket 02
- [x] Sign-up without the consent tick is rejected. A successful sign-up stores the consent with the current privacy policy version and the consent time
- [x] A duplicate email reports an error, but reveals nothing beyond that error
- [x] The mailer interface has a fake for tests; emails are sent through a pg-boss job; production uses a transactional email provider, chosen by configuration
- [x] The email verification link uses a time-limited single-use token; once used, the account is marked verified
- [x] A customer token calling `/api/admin/*` gets 401/403, even when the customer's email matches a staff member's email
- [x] The website has sign-up, sign-in, sign-out and a minimal account page; every page works well on a phone
- [x] HTTP tests for:
  - sign-up with and without consent;
  - reading the verification email from the fake mailer, then verifying;
  - sign-in, refresh and sign-out;
  - customer tokens blocked at the admin API

**Implementation decisions (2026-10-23):**
- Customer API: `POST /api/auth/register` (201, returns tokens like sign-in, i.e. signing up also signs in), `POST /api/auth/login`, `POST /api/auth/refresh`, `DELETE /api/auth/refresh` (sign-out), `POST /api/auth/verify-email` (204; a wrong, used or expired token is 400 `VALIDATION_ERROR`). Needing a customer access token: `GET /api/account/me` (`CustomerProfile`), `POST /api/account/email-verification` (resend the email, 202; already verified gives 204 and sends nothing). The refresh cookie is named `customer_refresh`, path `/api/auth/refresh`. Shared schemas: `RegisterRequest` (`acceptPrivacyPolicy: true`), `VerifyEmailRequest`, `CustomerProfile`, `CUSTOMER_PASSWORD_MIN_LENGTH`.
- Ticket 02's session core became `createSessions(options)` in `api/src/auth/session-routes.ts`, returning `{ routes, start }`; `start(req, res, subjectId, status)` opens a session for another route (sign-up). `newOpaqueToken`/`hashOpaqueToken` moved to `api/src/auth/opaque-token.ts` so emailed tokens share them.
- Consent lives in a separate table `customer_consent` (customer, policy version id, time), append-only through a trigger like `content_page_version`, so consenting to a new version later adds a row. The version is read with `findCurrentPrivacyPolicy` in the account creation transaction. Without a published privacy policy, sign-up returns 503 `SERVICE_UNAVAILABLE`.
- Single-use tokens live in `customer_token` (SHA-256 hash, `purpose`, expiry, `used_at`); ticket 06 adds the value `password_reset` to the enum `customer_token_purpose`. Verification links expire after 48 hours, of the form `${SITE_URL}/xac-minh-email?token=…`; that page calls the API during SSR.
- Email: `Jobs` (`api/src/jobs/jobs.ts`) wraps pg-boss, queue `send-email` (5 retries, with backoff). Routes call `emails.sendEmail(tx, mail)`; the job is written by that same transaction (`fromPrisma`), so a rolled-back sign-up sends no email. `AppDeps` drops `mailer` and adds `emails: EmailQueue` and `siteUrl`; only the worker uses the mailer now. Tests run real pg-boss on each test's DB (the pg-boss schema is preinstalled in the template DB) and read emails from `InMemoryMailer` with `vi.waitFor`.
- New API configuration: `SITE_URL` (required), `MAIL_PROVIDER=resend|log` (required), `RESEND_API_KEY`, `MAIL_FROM`. docker-compose defaults to `log` (writes emails to the log, sends nothing). New dependency: `pg-boss`.
- Customer passwords at least 8 characters (staff 12). Emails stored lowercase, a duplicate email (case-insensitive) returns 409 `CONFLICT` "Email này đã được đăng ký" (this email is already registered); an email matching a staff member can still sign up (ADR 0001).
- Website: `/dang-ky`, `/dang-nhap`, `/tai-khoan` (email, verification status, resend button, consented version and time, sign-out button), `/xac-minh-email`; the header has a "Tài khoản" (account) link. The customer session is held in the browser (`useCustomerSession`): the refresh cookie is only sent to `/api/auth/refresh`, so the Nuxt server does not know who the customer is, so the account page loads data after mount instead of `useAsyncData` (a deliberate deviation from CODING_STANDARDS "Web"). `scripts/smoke.ts` checks the new pages.
- Needs owner confirmation: Resend as the transactional email provider (only the `ResendMailer` class changes if another is chosen), and blocking sign-up while there is no privacy policy.
- Still open: resending the verification email is not rate limited yet (rate limiting belongs to ticket 06). Emails are text only, no HTML yet.
- After the whole-branch review (2026-10-30): the pg-boss job `delete-expired` runs at 3 a.m. every night (Vietnam time), deleting expired `refresh_token`, `customer_token` rows and `rate_limit_bucket` rows past the longest window (`api/src/jobs/cleanup.ts`).
