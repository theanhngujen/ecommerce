# 03: Permissions, staff management and the audit log

**What to build:**
- The owner uses the admin to create staff, assign one or more roles (owner, sales, warehouse, accountant), change roles and lock accounts.
- Staff only see and call the features their roles allow.
- Role changes take effect on the next request, even while the person's access token is still valid.
- Locking an account invalidates all of that person's sessions.
- Every staff action is written to an append-only audit log. The owner views and filters the audit log in the admin.

This ticket creates the mechanism for declaring an endpoint's permission and the mechanism for writing audit records in the same transaction. Every later admin ticket reuses both.

**Blocked by:** 02 (Staff sign-in and JWT sessions)

**Status:** resolved

- [x] Four fixed roles, each mapping to a set of permissions defined in code: `staff.manage`, `catalog.edit`, `price.edit`, `media.upload`, `document.view`, `content.edit`, `audit.view`. Owner has all of them
- [x] Permissions are computed from the current roles read from the DB on each request. Admin endpoints declare the permission they need; missing it returns 403 with a uniform error code
- [x] People with `staff.manage` can create staff, assign and change roles, lock and unlock accounts
- [x] Locking an account or changing roles revokes all of that person's refresh tokens. A locked account cannot sign in or refresh
- [x] The audit log stores: actor, action, entity type and id, before/after data, IP, user agent, time. Records are written in the same transaction as the business change
- [x] No endpoint to edit or delete audit records. The read endpoint requires `audit.view`, filterable by person, entity type and time range, paged
- [x] The admin has a staff list (create, change roles, lock) and an audit page with filters. The menu shows only the entries the user has permission for
- [x] HTTP tests for:
  - missing permission gives 403;
  - role changes take effect immediately with an old access token;
  - locking an account makes refresh fail;
  - a failed or rolled-back action leaves no audit record;
  - there is no way to edit or delete audit records

**Decisions after code review (2026-10-22):**
- Role → permission table (`api/src/auth/permissions.ts`): owner has everything; sales has `catalog.edit`, `media.upload`, `content.edit`; warehouse has `catalog.edit`, `media.upload`, `document.view`; accountant has `price.edit`, `document.view`, `audit.view`. Sales **does not** have `price.edit`: only owner and accountant can change prices.
- Staff are never deleted, only locked, since the audit log references them. Editing staff name/email moved to ticket 17.
- Two things beyond the original scope are kept: there is always at least one active owner (removing the owner role from, or locking, the last owner is rejected with 409), and the endpoint `GET /api/admin/audit/actors` provides the list of actors for the audit filter.
