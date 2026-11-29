import { StaffProfile } from '@ecommerce/shared'
import { createTokenSession, isUnauthorized } from '@ecommerce/web-kit'
import { computed, readonly, ref } from 'vue'
import { canOpenPage, hasPermission, type PermissionNeed } from './permissions.ts'

// The admin runs only in the browser, so module variables are enough to hold the session.
const tokens = createTokenSession('/api/admin/auth')
const profile = ref<StaffProfile | null>(null)
let toSignIn: () => unknown = () => {}

/** Where an ended or expired session goes; the router registers it (no import cycle with the pages). */
export function onSignedOut(handler: () => unknown) {
  toSignIn = handler
}

async function login(email: string, password: string) {
  await tokens.start('/login', { email, password })
  profile.value = null
}

async function logout() {
  await tokens.end()
  profile.value = null
  await toSignIn()
}

export type AdminFetchOptions = Parameters<typeof tokens.authorizedFetch>[1]

/** Calls `/api/admin/*` with the access token; an expired session goes to the sign-in page. */
export async function adminFetch(path: string, options?: AdminFetchOptions): Promise<unknown> {
  try {
    return await tokens.authorizedFetch(path, options)
  } catch (error) {
    if (isUnauthorized(error)) await toSignIn()
    throw error
  }
}

/** Reloads the signed-in staff member and permissions, so the menu follows a role change. */
async function loadProfile(): Promise<StaffProfile> {
  profile.value = StaffProfile.parse(await adminFetch('/api/admin/me'))
  return profile.value
}

const can = (need: PermissionNeed) => hasPermission(profile.value?.permissions, need)
const canOpen = (to: string) => canOpenPage(profile.value?.permissions, to)

const session = {
  isLoggedIn: computed(() => tokens.accessToken.value !== null),
  profile: readonly(profile),
  refresh: tokens.refresh,
  login,
  logout,
  adminFetch,
  loadProfile,
  can,
  canOpen,
}
export type AdminSession = typeof session

export function useAdminSession(): AdminSession {
  return session
}
