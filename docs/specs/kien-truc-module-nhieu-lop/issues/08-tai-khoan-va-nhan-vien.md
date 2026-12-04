# 08: The account, staff and audit group

**What to build:**
- Staff and customer sign-in, customer accounts, staff management, viewing the audit log. Rate limits on sign-in, password reset and sign-up stay as they are.

**Blocked by:** 02, 03

**Status:** resolved

- [x] Each module (`auth`, `staff`, `customer-auth`, `customer`, `audit-log`) has every layer per the spec's "Folder structure" section; other modules import only through `index.ts`.
- [x] This group's old code (routes in `routes/`, files in the old domain folders) is deleted; `app.ts`/`modules/index.ts` mount the new modules.
- [x] Every state transition locks the row; audit inside the transaction; error messages, `fields` and audit content unchanged word for word.
- [x] Typecheck, lint, the API suite (CI) and `pnpm smoke` pass without changing tests.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- `access-token.ts` and `password.ts` moved into `core/auth/` (not into the `auth` module as the spec's table said): `require-auth` in core uses them, and core may not import modules. `normalizeEmail` split out to `core/auth/email.ts`.
- `auth/session-routes.ts` split into `SessionService` (sign-in, rotation, sign-out; no HTTP) and `SessionController` (the `X-Client` header, cookies). `createSessions` builds sessions per domain: the `auth` module for staff (`/api/admin/auth`), `customer-auth` for customers (`/api/auth`). `refresh-tokens.ts` moved as is to `auth/refresh-token.ts`.
- `customers/*` moved as is into `customer-auth/`. The `customer` module (`/api/account`) opens a new session after a password change through `CustomerAuthModule.sessions`; it mounts after the other `/account/…` routes.
- `seedOwner` lives in `staff/staff.seed.ts`, exported through `staff/index.ts` for the seed command and tests.
- Editing staff still takes the `staff.owners` advisory lock before reading the row (preventing two owners demoting each other), as before.
- Tests only changed import paths (`test/support/staff.ts`). The API suite (needs Docker) runs in CI.
