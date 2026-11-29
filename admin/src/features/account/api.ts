import { AuditActors, AuditPage, StaffList, type StaffRole } from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Staff and audit calls. Sign-in goes through the session (`useAdminSession().login`).

export const listStaff = async () => StaffList.parse(await adminFetch('/api/admin/staff')).items

export const createStaff = (body: { email: string; name: string; password: string; roles: StaffRole[] }) =>
  adminFetch('/api/admin/staff', { method: 'POST', body })

export const updateStaff = (id: string, body: { name: string; email: string } | undefined) =>
  adminFetch(`/api/admin/staff/${id}`, { method: 'PUT', body })

export const setStaffRoles = (id: string, roles: StaffRole[] | undefined) =>
  adminFetch(`/api/admin/staff/${id}/roles`, { method: 'PUT', body: { roles } })

export const setStaffLocked = (id: string, locked: boolean) =>
  adminFetch(`/api/admin/staff/${id}/${locked ? 'lock' : 'unlock'}`, { method: 'POST' })

/** Filters as the page builds them: empty filters are `undefined` and left out of the URL. */
export const listAudit = async (query: Record<string, string | number | undefined>) =>
  AuditPage.parse(await adminFetch('/api/admin/audit', { query }))

/** Staff with at least one audit entry, for the filter. */
export const listAuditActors = async () => AuditActors.parse(await adminFetch('/api/admin/audit/actors')).items
