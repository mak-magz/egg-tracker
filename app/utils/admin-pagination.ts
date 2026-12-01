import type { AdminMigrationTenant, AdminUserItem } from '~/composables/useAdmin'

export type UserRoleFilter = 'all' | 'tenant' | 'admin'
export type MigrationStatusFilter = 'all' | 'up_to_date' | 'pending' | 'error'

export interface PaginationRange {
  start: number
  end: number
  total: number
  label: string
}

/** Compute `"Showing X–Y of Z"` range copy; returns empty label when `total <= 0`. */
export function computePaginationRange(page: number, limit: number, total: number): PaginationRange {
  if (total <= 0 || limit <= 0) {
    return { start: 0, end: 0, total: 0, label: '' }
  }
  const safePage = Math.max(1, Math.floor(page))
  const start = Math.min((safePage - 1) * limit + 1, total)
  const end = Math.min(safePage * limit, total)
  return {
    start,
    end,
    total,
    label: `Showing ${start}–${end} of ${total}`,
  }
}

/** Return the 1-indexed page slice of an array for client-side pagination. */
export function paginateSlice<T>(items: readonly T[], page: number, limit: number): T[] {
  if (items.length === 0 || limit <= 0) return []
  const safePage = Math.max(1, Math.floor(page))
  const start = (safePage - 1) * limit
  return items.slice(start, start + limit)
}

/** Filter loaded Firebase Auth users by role pill (`all` | `tenant` | `admin`). */
export function filterAdminUsers(users: readonly AdminUserItem[], role: UserRoleFilter): AdminUserItem[] {
  if (role === 'tenant') return users.filter(u => !u.isAdmin)
  if (role === 'admin') return users.filter(u => Boolean(u.isAdmin))
  return [...users]
}

/** Filter fleet migration tenant rows by status pill (`all` | `up_to_date` | `pending` | `error`). */
export function filterAdminMigrationTenants(
  tenants: readonly AdminMigrationTenant[],
  status: MigrationStatusFilter,
): AdminMigrationTenant[] {
  if (status === 'all') return [...tenants]
  return tenants.filter(t => t.status === status)
}
