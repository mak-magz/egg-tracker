/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listAdminAuditLogs } from '../../server/repositories/admin-audit'
import { listAdminTenantOptions, listAdminTenants } from '../../server/repositories/admin-tenants'
import { getFleetSyncTelemetry, getTenantSyncIssues } from '../../server/repositories/admin-sync'
import * as tursoDb from '../../server/db/turso'
import * as controlSchema from '../../server/db/schema/control'

describe('listAdminAuditLogs pagination & filtering', () => {
  beforeEach(() => {
    vi.spyOn(tursoDb, 'ensureControlDbBootstrapped').mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('applies query filter to both rows and COUNT(*), orders deterministically, and slices by page/limit', async () => {
    const sampleRows = [
      {
        id: 'log-1',
        operatorEmail: 'alice@tamago.farm',
        actionType: 'tenant_settings_update',
        targetId: 't-1',
        summary: 'Updated farm settings',
        details: '{"eggsPerTray":30}',
        createdAt: '2026-06-02T10:00:00.000Z',
      },
      {
        id: 'log-2',
        operatorEmail: 'alice@tamago.farm',
        actionType: 'user_assign',
        targetId: 'u-1',
        summary: 'Assigned user',
        details: null,
        createdAt: '2026-06-01T10:00:00.000Z',
      },
    ]

    const rowsWhereSpy = vi.fn()
    const countWhereSpy = vi.fn()
    const orderBySpy = vi.fn()
    const limitSpy = vi.fn()
    const offsetSpy = vi.fn()

    vi.spyOn(tursoDb, 'getControlDb').mockReturnValue({
      select: (fields?: any) => ({
        from: () => {
          if (fields && 'total' in fields) {
            return {
              where: (predicate: any) => {
                countWhereSpy(predicate)
                return Promise.resolve([{ total: 12 }])
              },
            }
          }

          const buildOrderChain = () => ({
            orderBy: (...args: any[]) => {
              orderBySpy(...args)
              return {
                limit: (l: number) => {
                  limitSpy(l)
                  return {
                    offset: (o: number) => {
                      offsetSpy(o)
                      return Promise.resolve(sampleRows)
                    },
                  }
                },
              }
            },
          })

          return {
            where: (predicate: any) => {
              rowsWhereSpy(predicate)
              return buildOrderChain()
            },
            ...buildOrderChain(),
          }
        },
      }),
    } as any)

    const result = await listAdminAuditLogs({ page: 2, limit: 10, query: '  alice  ' })

    expect(rowsWhereSpy).toHaveBeenCalledTimes(1)
    expect(countWhereSpy).toHaveBeenCalledTimes(1)
    expect(rowsWhereSpy.mock.calls[0][0]).toBeDefined()
    expect(countWhereSpy.mock.calls[0][0]).toBeDefined()

    // Deterministic createdAt DESC, id ASC ordering (2 orderBy expressions)
    expect(orderBySpy).toHaveBeenCalledTimes(1)
    expect(orderBySpy.mock.calls[0].length).toBe(2)

    expect(limitSpy).toHaveBeenCalledWith(10)
    expect(offsetSpy).toHaveBeenCalledWith(10)

    expect(result).toEqual({
      logs: sampleRows,
      total: 12,
      page: 2,
      limit: 10,
    })
  })

  it('omits where clause when query is empty and clamps page/limit bounds', async () => {
    const rowsWhereSpy = vi.fn()
    const countWhereSpy = vi.fn()
    const limitSpy = vi.fn()
    const offsetSpy = vi.fn()

    vi.spyOn(tursoDb, 'getControlDb').mockReturnValue({
      select: (fields?: any) => ({
        from: () => {
          if (fields && 'total' in fields) {
            const res = Promise.resolve([{ total: 0 }])
            return Object.assign(res, {
              where: countWhereSpy,
            })
          }

          return {
            where: rowsWhereSpy,
            orderBy: () => ({
              limit: (l: number) => {
                limitSpy(l)
                return {
                  offset: (o: number) => {
                    offsetSpy(o)
                    return Promise.resolve([])
                  },
                }
              },
            }),
          }
        },
      }),
    } as any)

    const result = await listAdminAuditLogs({ page: -3, limit: 500, query: '   ' })

    expect(rowsWhereSpy).not.toHaveBeenCalled()
    expect(countWhereSpy).not.toHaveBeenCalled()
    expect(limitSpy).toHaveBeenCalledWith(100)
    expect(offsetSpy).toHaveBeenCalledWith(0)
    expect(result).toEqual({ logs: [], total: 0, page: 1, limit: 100 })
  })
})

describe('listAdminTenants & listAdminTenantOptions pagination & filtering', () => {
  beforeEach(() => {
    vi.spyOn(tursoDb, 'ensureControlDbBootstrapped').mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('applies SQL search/tier filtering to both rows and COUNT(*), paginates, and scopes membership counts to current page', async () => {
    const pageTenants = [
      {
        id: 't-2',
        name: 'Sunny Acres',
        tier: 'premium',
        eggsPerTray: 30,
        currency: 'PHP',
        dbUrl: 'libsql://sunny.turso.io',
        dbAuthToken: 'secret-token',
        createdAt: '2026-05-02T00:00:00.000Z',
        updatedAt: '2026-05-02T00:00:00.000Z',
      },
      {
        id: 't-3',
        name: 'Sunny Valley',
        tier: 'premium',
        eggsPerTray: 30,
        currency: 'PHP',
        dbUrl: 'file:local-tenant-t-3.db',
        dbAuthToken: null,
        createdAt: '2026-05-01T00:00:00.000Z',
        updatedAt: '2026-05-01T00:00:00.000Z',
      },
    ]

    const tenantsWhereSpy = vi.fn()
    const countWhereSpy = vi.fn()
    const membershipsWhereSpy = vi.fn()
    const membershipsGroupBySpy = vi.fn()
    const limitSpy = vi.fn()
    const offsetSpy = vi.fn()

    vi.spyOn(tursoDb, 'getControlDb').mockReturnValue({
      select: (fields?: any) => ({
        from: (table: any) => {
          if (table === controlSchema.memberships) {
            return {
              where: (predicate: any) => {
                membershipsWhereSpy(predicate)
                return {
                  groupBy: (col: any) => {
                    membershipsGroupBySpy(col)
                    return Promise.resolve([{ tenantId: 't-2', memberCount: 3 }])
                  },
                }
              },
            }
          }

          if (fields && 'total' in fields) {
            return {
              where: (predicate: any) => {
                countWhereSpy(predicate)
                return Promise.resolve([{ total: 7 }])
              },
            }
          }

          return {
            where: (predicate: any) => {
              tenantsWhereSpy(predicate)
              return {
                orderBy: () => ({
                  limit: (l: number) => {
                    limitSpy(l)
                    return {
                      offset: (o: number) => {
                        offsetSpy(o)
                        return Promise.resolve(pageTenants)
                      },
                    }
                  },
                }),
              }
            },
          }
        },
      }),
    } as any)

    const result = await listAdminTenants({
      page: 2,
      limit: 2,
      search: 'Sunny',
      tier: 'premium',
    })

    expect(tenantsWhereSpy).toHaveBeenCalledTimes(1)
    expect(countWhereSpy).toHaveBeenCalledTimes(1)
    expect(limitSpy).toHaveBeenCalledWith(2)
    expect(offsetSpy).toHaveBeenCalledWith(2)

    expect(membershipsWhereSpy).toHaveBeenCalledTimes(1)
    expect(membershipsGroupBySpy).toHaveBeenCalledTimes(1)

    expect(result.page).toBe(2)
    expect(result.limit).toBe(2)
    expect(result.total).toBe(7)
    expect(result.tenants).toHaveLength(2)
    expect(result.tenants[0]).toMatchObject({
      id: 't-2',
      name: 'Sunny Acres',
      tier: 'premium',
      dbType: 'turso',
      hasToken: true,
      memberCount: 3,
    })
    expect(result.tenants[1]).toMatchObject({
      id: 't-3',
      name: 'Sunny Valley',
      tier: 'premium',
      dbType: 'local',
      hasToken: false,
      memberCount: 0,
    })
  })

  it('skips membership query when tenant page is empty and omits where when tier is all and search is blank', async () => {
    const tenantsWhereSpy = vi.fn()
    const countWhereSpy = vi.fn()
    const membershipsSpy = vi.fn()

    vi.spyOn(tursoDb, 'getControlDb').mockReturnValue({
      select: (fields?: any) => ({
        from: (table: any) => {
          if (table === controlSchema.memberships) {
            membershipsSpy()
            return { where: () => ({ groupBy: () => Promise.resolve([]) }) }
          }
          if (fields && 'total' in fields) {
            const res = Promise.resolve([{ total: 0 }])
            return Object.assign(res, { where: countWhereSpy })
          }
          return {
            where: tenantsWhereSpy,
            orderBy: () => ({
              limit: () => ({
                offset: () => Promise.resolve([]),
              }),
            }),
          }
        },
      }),
    } as any)

    const result = await listAdminTenants({ page: 1, limit: 20, tier: 'all', search: '  ' })

    expect(tenantsWhereSpy).not.toHaveBeenCalled()
    expect(countWhereSpy).not.toHaveBeenCalled()
    expect(membershipsSpy).not.toHaveBeenCalled()
    expect(result).toEqual({ tenants: [], total: 0, page: 1, limit: 20 })
  })

  it('listAdminTenantOptions returns ordered { id, name } options', async () => {
    const orderBySpy = vi.fn()
    const mockOptions = [
      { id: 't-a', name: 'Alpha Farm' },
      { id: 't-b', name: 'Beta Farm' },
    ]

    vi.spyOn(tursoDb, 'getControlDb').mockReturnValue({
      select: (fields?: any) => {
        expect(fields).toHaveProperty('id')
        expect(fields).toHaveProperty('name')
        return {
          from: () => ({
            orderBy: (...args: any[]) => {
              orderBySpy(...args)
              return Promise.resolve(mockOptions)
            },
          }),
        }
      },
    } as any)

    const result = await listAdminTenantOptions()

    expect(orderBySpy).toHaveBeenCalledTimes(1)
    expect(orderBySpy.mock.calls[0].length).toBe(2)
    expect(result).toEqual({ options: mockOptions })
  })
})

describe('getFleetSyncTelemetry pre-fan-out pagination', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('paginates controlSchema.tenants in SQL before fan-out and only opens tenant clients for the current page', async () => {
    const pageTenants = [
      { id: 't-3', name: 'Farm Three', dbUrl: 'file:t3.db', dbAuthToken: null },
      { id: 't-4', name: 'Farm Four', dbUrl: 'libsql://t4.turso.io', dbAuthToken: 'tok-4' },
    ]

    const orderBySpy = vi.fn()
    const limitSpy = vi.fn()
    const offsetSpy = vi.fn()

    vi.spyOn(tursoDb, 'getControlDb').mockReturnValue({
      select: (fields?: any) => ({
        from: () => {
          if (fields && 'total' in fields) {
            return Promise.resolve([{ total: 5 }])
          }
          return {
            orderBy: (...args: any[]) => {
              orderBySpy(...args)
              return {
                limit: (l: number) => {
                  limitSpy(l)
                  return {
                    offset: (o: number) => {
                      offsetSpy(o)
                      return Promise.resolve(pageTenants)
                    },
                  }
                },
              }
            },
          }
        },
      }),
    } as any)

    const mockExecute = vi.fn().mockImplementation(async (sql: string) => {
      if (sql.includes('sqlite_master')) return { rows: [{ name: 'change_log' }] }
      if (sql.includes('MAX(version)')) return { rows: [{ max_ver: 42 }] }
      if (sql.includes('ORDER BY version DESC LIMIT 1')) {
        return { rows: [{ device_id: 'dev-1', occurred_at: '2026-06-01T12:00:00.000Z' }] }
      }
      if (sql.includes('COUNT(DISTINCT device_id)')) return { rows: [{ cnt: 2 }] }
      if (sql.includes('sync_rejections')) return { rows: [{ cnt: 0 }] }
      return { rows: [] }
    })

    const getClientSpy = vi.spyOn(tursoDb, 'getTenantLibsqlClient').mockReturnValue({
      execute: mockExecute,
    } as any)

    const result = await getFleetSyncTelemetry({ page: 2, limit: 2 })

    expect(orderBySpy).toHaveBeenCalledTimes(1)
    expect(limitSpy).toHaveBeenCalledWith(2)
    expect(offsetSpy).toHaveBeenCalledWith(2)

    // Only called for the 2 tenants on page 2, not all 5 total tenants
    expect(getClientSpy).toHaveBeenCalledTimes(2)
    expect(getClientSpy).toHaveBeenNthCalledWith(1, 'file:t3.db', undefined)
    expect(getClientSpy).toHaveBeenNthCalledWith(2, 'libsql://t4.turso.io', 'tok-4')

    expect(result.total).toBe(5)
    expect(result.page).toBe(2)
    expect(result.limit).toBe(2)
    expect(result.telemetry).toHaveLength(2)
    expect(result.telemetry.map(t => t.tenantId)).toEqual(['t-3', 't-4'])
    expect(result.telemetry[0].changeLogVersion).toBe(42)
  })
})

describe('getTenantSyncIssues pagination', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('executes LIMIT/OFFSET query and COUNT(*) query and returns { issues, total, page, limit }', async () => {
    const mockTenant = {
      id: 't-1',
      name: 'Pastures Farm',
      dbUrl: 'libsql://pastures.turso.io',
      dbAuthToken: 'tok-1',
    }

    vi.spyOn(tursoDb, 'getControlDb').mockReturnValue({
      select: () => ({
        from: () => ({
          where: () => Promise.resolve([mockTenant]),
        }),
      }),
    } as any)

    const executeSpy = vi.fn().mockImplementation(async (arg: any) => {
      if (typeof arg === 'string' && arg.includes('COUNT(*)')) {
        return { rows: [{ c: 9 }] }
      }
      return {
        rows: [
          {
            id: 'rej-1',
            mutation_id: 'mut-1',
            device_id: 'dev-1',
            mutation_type: 'sale.create',
            entity_ref: 'sale-100',
            error_code: 'insufficient_stock',
            reason: 'Negative inventory',
            error_message: 'Not enough stock',
            occurred_at: '2026-06-01T08:00:00.000Z',
            rejected_at: '2026-06-01T08:01:00.000Z',
            resolved_at: null,
          },
        ],
      }
    })

    vi.spyOn(tursoDb, 'getTenantLibsqlClient').mockReturnValue({
      execute: executeSpy,
    } as any)

    const result = await getTenantSyncIssues('t-1', { page: 3, limit: 4 })

    expect(executeSpy).toHaveBeenCalledTimes(2)
    expect(executeSpy.mock.calls[0][0]).toMatchObject({
      sql: expect.stringContaining('LIMIT ? OFFSET ?'),
      args: [4, 8],
    })
    expect(executeSpy.mock.calls[1][0]).toBe('SELECT COUNT(*) as c FROM sync_rejections WHERE resolved_at IS NULL')

    expect(result).toEqual({
      issues: [
        {
          id: 'rej-1',
          mutationId: 'mut-1',
          deviceId: 'dev-1',
          mutationType: 'sale.create',
          entityRef: 'sale-100',
          errorCode: 'insufficient_stock',
          reason: 'Negative inventory',
          error: 'Not enough stock',
          occurredAt: '2026-06-01T08:00:00.000Z',
          rejectedAt: '2026-06-01T08:01:00.000Z',
          resolvedAt: null,
          payload: {
            mutationType: 'sale.create',
            entityRef: 'sale-100',
            errorCode: 'insufficient_stock',
            reason: 'Negative inventory',
          },
        },
      ],
      total: 9,
      page: 3,
      limit: 4,
    })
  })
})
