# 17: Editing staff details

**What to build:**
- People with `staff.manage` can edit a staff member's name and email in the admin.
- Staff are never deleted; to revoke access, lock the account (ticket 03).

**Blocked by:** 03 (Permissions, staff management and the audit log)

**Status:** resolved

- [x] The endpoint editing a staff member's name and email requires `staff.manage`; without it, 403
- [x] The email is normalised as at creation and must be unique; a duplicate is 409 with an error on field `email`
- [x] Changing the email revokes all of that person's refresh tokens
- [x] Each edit writes the audit `staff.update` with before/after data, in the same transaction; an edit that changes nothing writes no audit
- [x] No endpoint deletes staff
- [x] The staff list page has an action to edit name and email
- [x] HTTP tests for:
  - a successful edit writes an audit with before/after;
  - a duplicate email is rejected and leaves no audit;
  - changing the email makes the old refresh token fail;
  - without `staff.manage`, 403

**Implementation decisions (2026-10-23):**
- Route `PUT /api/admin/staff/:id` with body `UpdateStaffRequest` (`{ name, email }`, both required, in `@ecommerce/shared`), returning `StaffSummary`. Uses the existing `staff.manage` permission (declared at router level), no new permission.
- Goes through the `updateStaff` helper shared with role changes/locking, so the "at least one owner remains" check still applies. The helper now only revokes sessions when the email, roles or lock status change; changing only the name keeps sessions.
- A duplicate email is stopped by the unique index (P2002): the transaction rolls back and returns 409 `CONFLICT` with `fields: [{ path: 'email' }]`, rather than checking first and then writing.
- People with `staff.manage` can edit their own name and email (changing their own email revokes their own sessions too).
