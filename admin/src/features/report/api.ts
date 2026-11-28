import { ExceptionsReport } from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

/** Pending decisions for the exceptions board (spec M7). */
export async function fetchExceptions(): Promise<ExceptionsReport> {
  return ExceptionsReport.parse(await adminFetch('/api/admin/reports/exceptions'))
}
