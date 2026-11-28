import { isUnauthorized } from '@ecommerce/web-kit'
import type { RouteLocationNormalized } from 'vue-router'
import type { AdminSession } from '@/shared/useAdminSession.ts'

type GuardSession = Pick<AdminSession, 'refresh' | 'loadProfile' | 'can'> & { isLoggedIn: { readonly value: boolean } }

/**
 * Admin pages need a staff session; without an access token, try a refresh before sending to sign-in. Routes declaring
 * `meta.permission` send users without it to the admin home. `meta.public` routes (sign-in) skip all of this.
 */
export function createAdminGuard(session: GuardSession) {
  return async (to: Pick<RouteLocationNormalized, 'meta'>) => {
    if (to.meta.public) return true
    if (!session.isLoggedIn.value && !(await session.refresh())) return '/admin/login'
    try {
      await session.loadProfile()
    } catch (error) {
      if (isUnauthorized(error)) return '/admin/login'
      throw error
    }
    if (to.meta.permission && !session.can(to.meta.permission)) return '/admin'
    return true
  }
}
