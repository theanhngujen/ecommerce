# 02: Staff sign-in and JWT sessions

**What to build:**
- The first owner is created by a seed command or CLI at installation.
- Staff sign in at `/admin/login` and reach an empty admin page showing only their name.
- The session survives page reloads thanks to the refresh token. The session expires by itself after 12 hours. Signing out works.
- The same API works for a future mobile app: the refresh token is sent in the body instead of a cookie.

This ticket builds the shared authentication core. Ticket 05 reuses this core for the customer domain.

**Blocked by:** 01 (End-to-end walking skeleton)

**Status:** resolved

- [x] A separate `staff` table, passwords hashed with argon2id, room for 2FA but not enabled; no self sign-up endpoint
- [x] A seed/CLI command creates the first owner, running it again creates no duplicate
- [x] Access tokens live 15 minutes, audience staff, the payload holds no permissions
- [x] Refresh tokens live 12 hours, stored hashed, with a family; each refresh issues a new token and invalidates the old one
- [x] Reusing an already used refresh token revokes the whole family, and every later refresh of that family is rejected
- [x] `X-Client: web`: the refresh token is in an httpOnly, Secure, SameSite=Strict cookie whose path is only the refresh endpoint. `X-Client: mobile`: the refresh token is sent and received in the body
- [x] Signing out revokes the current refresh token
- [x] The `/api/admin/*` middleware only accepts valid access tokens with the staff audience
- [x] A wrong email or password returns the same message, not revealing whether the email exists
- [x] The `/admin` page (SPA) has a sign-in screen, keeps the access token in memory, refreshes by itself on expiry, has a sign-out button
- [x] HTTP tests for: sign-in, refresh with rotation, reuse revoking the family, both the web and mobile channels, sign-out

## Comments

**2026-10-21:** Completed in commit `ff21930`. Checked by actually running:
- `pnpm lint`, `pnpm typecheck`, `pnpm test` at the repo root are all green (25 tests, 16 of them authentication tests over HTTP).
- `docker compose up --build`: running `pnpm seed:owner` twice creates only one owner; through Caddy, web-channel sign-in sets the cookie `HttpOnly; Secure; SameSite=Strict; Path=/api/admin/auth/refresh`, refresh returns 200, sign-out returns 204 and then refresh gets 401. The `/admin/login` screen and the `/admin` page (refreshing on reload, signing out) were checked in a browser.
- The 12 hour session limit is absolute from sign-in: new tokens from rotation inherit the family's expiry. The 15 minute and 12 hour limits have no automated tests since the app does not take an injected clock yet.
- Sign-out is `DELETE /api/admin/auth/refresh`, so the cookie, sent only to the refresh endpoint, still reaches it.
- Left for later tickets: revoking all refresh tokens when locking the account or changing roles (03), on password change and sign-in rate limiting (06). Two admin tabs reloading at the same moment count as reusing a refresh token and revoke the whole family; whether to add a short grace period still needs deciding.
