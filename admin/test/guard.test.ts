import type { Permission } from '@ecommerce/shared'
import { describe, expect, it, vi } from 'vitest'
import type { RouteMeta } from 'vue-router'
import { createAdminGuard } from '@/app/guard.ts'
import { canOpenPage, hasPermission } from '@/shared/permissions.ts'

function fakeSession(opts: {
  loggedIn: boolean
  refreshes?: boolean
  permissions?: Permission[]
  profileError?: unknown
}) {
  return {
    isLoggedIn: { value: opts.loggedIn },
    refresh: vi.fn(async () => opts.refreshes ?? false),
    loadProfile: vi.fn(async () => {
      if (opts.profileError) throw opts.profileError
      return {} as never
    }),
    can: (need: Permission | readonly Permission[]) => hasPermission(opts.permissions ?? [], need),
  }
}
const to = (meta: RouteMeta) => ({ meta })

describe('admin guard', () => {
  it('lets the sign-in page through without a session', async () => {
    const session = fakeSession({ loggedIn: false })
    expect(await createAdminGuard(session)(to({ public: true }))).toBe(true)
    expect(session.refresh).not.toHaveBeenCalled()
  })

  it('sends to sign-in when there is no token and refresh fails', async () => {
    const session = fakeSession({ loggedIn: false, refreshes: false })
    expect(await createAdminGuard(session)(to({}))).toBe('/admin/login')
    expect(session.loadProfile).not.toHaveBeenCalled()
  })

  it('refreshes, reloads the profile, then opens the page', async () => {
    const session = fakeSession({ loggedIn: false, refreshes: true, permissions: ['order.view'] })
    expect(await createAdminGuard(session)(to({ permission: 'order.view' }))).toBe(true)
    expect(session.loadProfile).toHaveBeenCalledOnce()
  })

  it('sends to the admin home without the page permission', async () => {
    const session = fakeSession({ loggedIn: true, permissions: ['order.view'] })
    expect(await createAdminGuard(session)(to({ permission: 'staff.manage' }))).toBe('/admin')
  })

  it('accepts any one of several permissions', async () => {
    const session = fakeSession({ loggedIn: true, permissions: ['price.edit'] })
    expect(await createAdminGuard(session)(to({ permission: ['catalog.edit', 'price.edit'] }))).toBe(true)
  })

  it('sends to sign-in when the profile load gets 401', async () => {
    const session = fakeSession({ loggedIn: true, profileError: { status: 401 } })
    expect(await createAdminGuard(session)(to({}))).toBe('/admin/login')
  })
})

describe('canOpenPage', () => {
  it('follows the menu permissions', () => {
    expect(canOpenPage(['order.view'], '/admin/orders')).toBe(true)
    expect(canOpenPage(['catalog.edit'], '/admin/orders')).toBe(false)
    expect(canOpenPage([], '/admin')).toBe(true)
  })

  it('covers subpages outside the menu', () => {
    expect(canOpenPage(['support.handle'], '/admin/support/new')).toBe(true)
    expect(canOpenPage(['order.view'], '/admin/support/new')).toBe(false)
  })
})
