import type { PermissionNeed } from './shared/permissions.ts'

declare module 'vue-router' {
  interface RouteMeta {
    /** Permission the page needs (a list: at least one); checked by the guard in `app/guard.ts`. */
    permission?: PermissionNeed
    /** Open without a session (the sign-in page). */
    public?: boolean
    /** `false`: full-page screen without the admin layout. */
    layout?: false
  }
}

export {}
