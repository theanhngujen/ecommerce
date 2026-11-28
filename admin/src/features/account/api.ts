import { StaffList } from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Staff and audit calls. Sign-in goes through the session (`useAdminSession().login`).

export const listStaff = async () => StaffList.parse(await adminFetch('/api/admin/staff')).items
