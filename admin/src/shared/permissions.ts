import type { Permission } from '@ecommerce/shared'
import { ADMIN_PAGE_PERMISSIONS } from './menu.ts'

export type PermissionNeed = Permission | readonly Permission[]

/** Has this permission, or with a list, at least one of them. */
export function hasPermission(granted: readonly Permission[] | undefined, need: PermissionNeed): boolean {
  const anyOf: readonly Permission[] = typeof need === 'string' ? [need] : need
  return anyOf.some((p) => granted?.includes(p) ?? false)
}

/**
 * Whether admin page `to` can be opened: links, buttons or figures for another page show only when it can be opened.
 * Permissions come from `ADMIN_PAGE_PERMISSIONS` (menu and subpages), never restated locally (CODING_STANDARDS "Web").
 */
export function canOpenPage(granted: readonly Permission[] | undefined, to: string): boolean {
  const need = ADMIN_PAGE_PERMISSIONS.find((item) => item.to === to)?.permission
  return !need || hasPermission(granted, need)
}
