# 06: Customer forgotten password, password change, rate limiting

**What to build:**
- A customer who forgets their password gets an email with a reset link.
- A customer changing their password (from the forgotten password link or on the account page) signs out every other device.
- Sign-in and forgotten password are rate limited for both customers and staff, against password guessing.

**Blocked by:** 05 (Customer sign-up, sign-in, email verification)

**Status:** resolved

- [x] A forgotten password request always returns the same response, whether or not the email exists. If it exists, an email with a time-limited single-use token is sent
- [x] Resetting with a valid token changes the password. A used or expired token is rejected
- [x] Changing the password by any route revokes all of that customer's refresh tokens
- [x] Rate limits on customer sign-in, staff sign-in and forgotten password, by IP and by email. Exceeding a limit returns 429 with a uniform error code
- [x] The website has a forgotten password page, a reset password page and a change password form on the account page
- [x] HTTP tests for:
  - the forgot-then-reset flow, taking the link from the fake mailer;
  - reusing a reset token is rejected;
  - changing the password makes the old refresh fail;
  - exceeding a limit gives 429

**Implementation decisions (2026-10-23):**
- Customer API: `POST /api/auth/forgot-password` (`ForgotPasswordRequest`, always 202 with no body), `POST /api/auth/reset-password` (`ResetPasswordRequest`, 204; a wrong, used, expired or wrong-purpose token is 400 `VALIDATION_ERROR`), `POST /api/account/password` (needs a customer access token and the `X-Client` header; `ChangePasswordRequest`; a wrong current password is 400 with `fields` `currentPassword`; success returns `AuthTokens` of a new session for the current device, like sign-in).
- Reset links expire after 1 hour, of the form `${SITE_URL}/dat-lai-mat-khau?token=…`, stored in `customer_token` with purpose `password_reset`. `setCustomerPassword(db, customerId, hash)` (`api/src/customers/password-reset.ts`) is the only path that changes a customer password: in the same transaction it revokes all of the customer's refresh tokens and invalidates any outstanding reset links. The reset page only uses the token when the customer submits the form, not during SSR (so mailbox link scanners don't consume the token).
- Customer sessions: `customerSessions(prisma, secret, mountPath)` in `routes/customer-auth.ts` is created once in `app.ts` and passed through `CustomerAuthDeps.sessions`, so account routes can open a new session. `customerAuthRoutes(deps)` drops the `mountPath` parameter; `CustomerAuthDeps` drops `secret`. `session-routes.ts`'s `clientOf` is exported.
- Rate limiting: `enforceRateLimits(db, res, hits)` and `RATE_LIMITS` in `api/src/http/rate-limit.ts`. Fixed-window counters in the `rate_limit_bucket` table (the key is the SHA-256 of the limit name + IP/email/id, emails are never stored readable), updated with a single `INSERT … ON CONFLICT` statement so all API instances share them and concurrent requests are not undercounted. Exceeding returns 429 with a new error code `RATE_LIMITED` and a `Retry-After` header (seconds).
- Limits: sign-in 10 per 15 minutes per email and 50 per 15 minutes per IP, counted separately for customers and staff, counting correct passwords too and counting before verification; forgotten password 3 per hour per email and 20 per hour per IP; resending the verification email 3 per hour per customer (left over from ticket 05). The IP comes from `req.ip` (trust proxy for loopback and internal networks, i.e. the IP forwarded by Caddy).
- Website: `/quen-mat-khau`, `/dat-lai-mat-khau`, a change password form in `/tai-khoan` (`useCustomerSession().changePassword`), a "Quên mật khẩu?" (forgot password?) link on `/dang-nhap`. `scripts/smoke.ts` checks the two new pages. Shared customer test helpers moved to `api/test/support/customer.ts`.
- Needs owner confirmation: the limits above (the per-email limit also lets someone deliberately make an account temporarily unable to sign in for up to 15 minutes); the 1 hour reset link expiry.
- Still open: a forgotten password request for an email with an account costs one extra DB write, so response times may differ very slightly from emails without one. Changing the password on the account page has no separate rate limit (it already needs a valid access token). Staff cannot change their own password yet (outside this ticket's scope).
