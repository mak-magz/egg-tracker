import { describe, expect, it } from 'vitest'
import {
  computePaginationRange,
  filterAdminMigrationTenants,
  filterAdminUsers,
  paginateSlice,
} from '../../app/utils/admin-pagination'
import type { AdminMigrationTenant, AdminUserItem } from '../../app/composables/useAdmin'

describe('computePaginationRange', () => {
  it('computes range for page 1 and middle pages', () => {
    expect(computePaginationRange(1, 20, 84)).toEqual({
      start: 1,
      end: 20,
      total: 84,
      label: 'Showing 1–20 of 84',
    })
    expect(computePaginationRange(2, 20, 84)).toEqual({
      start: 21,
      end: 40,
      total: 84,
      label: 'Showing 21–40 of 84',
    })
  })

  it('clamps end to total on partial final page', () => {
    expect(computePaginationRange(5, 20, 84)).toEqual({
      start: 81,
      end: 84,
      total: 84,
      label: 'Showing 81–84 of 84',
    })
  })

  it('returns empty range label when total is 0 (never "Showing 1–0 of 0")', () => {
    expect(computePaginationRange(1, 20, 0)).toEqual({
      start: 0,
      end: 0,
      total: 0,
      label: '',
    })
  })

  it('handles single-page totals and invalid page/limit inputs safely', () => {
    expect(computePaginationRange(1, 20, 7)).toEqual({
      start: 1,
      end: 7,
      total: 7,
      label: 'Showing 1–7 of 7',
    })
    expect(computePaginationRange(0, 20, 15).start).toBe(1)
    expect(computePaginationRange(1, 0, 15).label).toBe('')
  })
})

describe('paginateSlice', () => {
  const items = Array.from({ length: 25 }, (_, i) => i + 1)

  it('returns exact page slices for client-side pagination', () => {
    expect(paginateSlice(items, 1, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(paginateSlice(items, 2, 10)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20])
    expect(paginateSlice(items, 3, 10)).toEqual([21, 22, 23, 24, 25])
  })

  it('returns empty array when page is past the end or list is empty', () => {
    expect(paginateSlice(items, 4, 10)).toEqual([])
    expect(paginateSlice([], 1, 10)).toEqual([])
  })
})

describe('filterAdminUsers', () => {
  const users: AdminUserItem[] = [
    { uid: 'u1', email: 'owner@farm.test', emailVerified: true, tenantId: 't1', farmName: 'Farm 1', isAdmin: false, createdAt: '2026-01-01' },
    { uid: 'u2', email: 'op@tamago.farm', emailVerified: true, isAdmin: true, adminRole: 'operator', createdAt: '2026-01-01' },
    { uid: 'u3', email: 'unassigned@farm.test', emailVerified: false, tenantId: null, createdAt: '2026-01-01' },
  ]

  it('filters users by role pill while preserving full-array counts', () => {
    expect(filterAdminUsers(users, 'all')).toHaveLength(3)
    expect(filterAdminUsers(users, 'tenant').map(u => u.uid)).toEqual(['u1', 'u3'])
    expect(filterAdminUsers(users, 'admin').map(u => u.uid)).toEqual(['u2'])
  })
})

describe('filterAdminMigrationTenants', () => {
  const tenants: AdminMigrationTenant[] = [
    { tenantId: 't1', farmName: 'Farm A', currentVersion: 'v2', status: 'up_to_date' },
    { tenantId: 't2', farmName: 'Farm B', currentVersion: 'v1', status: 'pending' },
    { tenantId: 't3', farmName: 'Farm C', currentVersion: 'v1', status: 'error', lastError: 'Timeout' },
  ]

  it('filters fleet migration rows by status pill', () => {
    expect(filterAdminMigrationTenants(tenants, 'all')).toHaveLength(3)
    expect(filterAdminMigrationTenants(tenants, 'up_to_date').map(t => t.tenantId)).toEqual(['t1'])
    expect(filterAdminMigrationTenants(tenants, 'pending').map(t => t.tenantId)).toEqual(['t2'])
    expect(filterAdminMigrationTenants(tenants, 'error').map(t => t.tenantId)).toEqual(['t3'])
  })
})
