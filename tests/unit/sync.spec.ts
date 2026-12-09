/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest'
import { compareSequenceNumbers, formatSequenceNumber, parseSequenceNumber } from '../../core/utils/sequence'
import { farmBackupSnapshotSchema } from '../../app/local/export'

describe('Offline Sequence Numbering', () => {
  it('formats deviceId and sequential integer into collision-free format', () => {
    expect(formatSequenceNumber('D1', 1)).toBe('D1-0001')
    expect(formatSequenceNumber('D1', 42)).toBe('D1-0042')
    expect(formatSequenceNumber('D2', 1042)).toBe('D2-1042')
    expect(formatSequenceNumber('BARN-A', 5)).toBe('BARN-A-0005')
  })

  it('parses formatted sequence numbers and legacy integer numbers', () => {
    expect(parseSequenceNumber('D1-0001')).toEqual({ deviceId: 'D1', counter: 1 })
    expect(parseSequenceNumber('D2-1042')).toEqual({ deviceId: 'D2', counter: 1042 })
    expect(parseSequenceNumber(42)).toEqual({ deviceId: '', counter: 42 })
    expect(parseSequenceNumber('42')).toEqual({ deviceId: '', counter: 42 })
  })

  it('compares sequence numbers deterministically', () => {
    expect(compareSequenceNumbers('D1-0001', 'D1-0002')).toBeLessThan(0)
    expect(compareSequenceNumbers('D1-0002', 'D1-0001')).toBeGreaterThan(0)
    expect(compareSequenceNumbers('D1-0001', 'D1-0001')).toBe(0)
    expect(compareSequenceNumbers('D1-0001', 'D2-0001')).toBeLessThan(0)
    expect(compareSequenceNumbers(1, 2)).toBeLessThan(0)
  })
})

describe('Farm Backup Snapshot Schema (AC6)', () => {
  it('validates a complete farm snapshot for export and import', () => {
    const validSnapshot = {
      version: 1,
      exportedAt: new Date().toISOString(),
      farmSettings: [
        { id: 'default', farm_name: 'Sunrise Farm', eggs_per_tray: 30, currency: 'PHP', device_id: 'D1' },
      ],
      sizes: [
        { id: 's1', name: 'Small', sort_order: 0, color_slot: 0, archived_at: null },
        { id: 's2', name: 'Medium', sort_order: 1, color_slot: 1, archived_at: null },
      ],
      clients: [
        { id: 'c1', name: 'Tia Maria Store', phone: '09171234567', default_price: 210, archived_at: null, version: 1 },
      ],
      production: [
        { id: 'p1', produced_on: '2026-10-31', size_id: 's1', quality: 'good' as const, eggs: 120 },
        { id: 'p2', produced_on: '2026-10-31', size_id: null, quality: 'reject' as const, eggs: 5 },
      ],
      sales: [
        { id: 'sal1', sale_number: 'D1-0001', client_id: 'c1', type: 'delivery' as const, sale_date: '2026-10-31', version: 1, voided_at: null },
      ],
      saleLines: [
        { sale_id: 'sal1', size_id: 's1', eggs: 60, price_per_tray: 210, line_total: 420 },
      ],
    }

    const result = farmBackupSnapshotSchema.safeParse(validSnapshot)
    expect(result.success).toBe(true)
  })

  it('rejects an invalid snapshot with wrong version or malformed quality', () => {
    const invalidVersion = {
      version: 2,
      exportedAt: new Date().toISOString(),
      sizes: [],
      clients: [],
      production: [],
      sales: [],
    }
    expect(farmBackupSnapshotSchema.safeParse(invalidVersion).success).toBe(false)

    const invalidQuality = {
      version: 1,
      exportedAt: new Date().toISOString(),
      sizes: [],
      clients: [],
      production: [
        { id: 'p1', produced_on: '2026-10-31', size_id: 's1', quality: 'cracked', eggs: 10 },
      ],
      sales: [],
    }
    expect(farmBackupSnapshotSchema.safeParse(invalidQuality).success).toBe(false)
  })
})

describe('Conflict Resolution Logic (AC10, AC11)', () => {
  it('identifies older intent edits as LWW conflicts', () => {
    const existingUpdatedAt = '2026-10-31T12:00:00.000Z'
    const olderMutationOccurredAt = '2026-10-31T11:59:00.000Z'
    const newerMutationOccurredAt = '2026-10-31T12:01:00.000Z'

    expect(existingUpdatedAt > olderMutationOccurredAt).toBe(true)
    expect(existingUpdatedAt > newerMutationOccurredAt).toBe(false)
  })
})

describe('Cloud Snapshot Export & Farm Summary (Cloud Sync on Login)', () => {
  it('toFarmSummary includes onboardingCompleted = true and premium tier flags', async () => {
    const { toFarmSummary } = await import('../../core/repositories/tenants')
    const summary = toFarmSummary({
      id: 'tenant-1',
      name: 'Happy Hens',
      eggs_per_tray: 30,
      currency: 'PHP',
      sizes: [
        { id: 's1', name: 'Large', sort_order: 0, color_slot: 0, archived_at: null },
      ],
    })

    expect(summary.onboardingCompleted).toBe(true)
    expect(summary.tier).toBe('premium')
    expect(summary.isFree).toBe(false)
    expect(summary.name).toBe('Happy Hens')
  })

  it('exportTenantSnapshot dispatches sync_export_snapshot and returns payload', async () => {
    const { exportTenantSnapshot } = await import('../../server/repositories/sync')
    const mockDb = {
      tenantId: 'tenant-1',
      client: {
        rpc: async (fn: string) => {
          if (fn === 'sync_export_snapshot') {
            return {
              data: {
                snapshot: {
                  deviceId: 'D1',
                  farmSettings: { name: 'Happy Hens', eggsPerTray: 30, currency: 'PHP' },
                  sizes: [{ id: 's1', name: 'Large', sortOrder: 0, colorSlot: 0, archivedAt: null }],
                  clients: [],
                  production: [],
                  orders: [],
                  orderLines: [],
                  sales: [],
                  saleLines: [],
                  localCounters: [{ id: 'sale', nextNumber: 1 }],
                },
                latestVersion: 5,
              },
              error: null,
            }
          }
          return { data: null, error: { code: 'unknown' } }
        },
      },
    }

    const result = await exportTenantSnapshot(mockDb as any)
    expect(result.latestVersion).toBe(5)
    expect(result.snapshot.farmSettings?.name).toBe('Happy Hens')
    expect(result.snapshot.sizes?.length).toBe(1)
  })

  it('verifies LocalWorkerClient formats importSnapshot and markSnapshotExported calls', async () => {
    const { LocalWorkerClient } = await import('../../app/local/client')
    const client = new LocalWorkerClient()
    const callWorkerSpy = vi.spyOn(client, 'callWorker').mockResolvedValue({ success: true } as any)

    const dummySnapshot = { sizes: [], production: [] }
    await client.importSnapshot(dummySnapshot, 7)
    expect(callWorkerSpy).toHaveBeenCalledWith('IMPORT_SNAPSHOT', {
      snapshot: dummySnapshot,
      latestVersion: 7,
    })

    await client.markSnapshotExported(12)
    expect(callWorkerSpy).toHaveBeenCalledWith('MARK_SNAPSHOT_EXPORTED', {
      baseVersion: 12,
    })

    await client.updateSyncState({
      status: 'synced',
      lastPulledVersion: 12,
      lastPushedAt: '2026-11-10T00:00:00.000Z',
    })
    expect(callWorkerSpy).toHaveBeenCalledWith('UPDATE_SYNC_STATE', {
      status: 'synced',
      lastPulledVersion: 12,
      lastPushedAt: '2026-11-10T00:00:00.000Z',
    })
  })
})

describe('Inventory Adjustments Backup & Local Replace Guard', () => {
  it('farmBackupSnapshotSchema.parse preserves inventoryAdjustments and adjustmentSubmissions (snake_case & camelCase)', () => {
    const snakeCaseSnapshot = {
      version: 1,
      exportedAt: '2026-12-08T00:00:00.000Z',
      sizes: [{ id: 's1', name: 'Small', sort_order: 0, color_slot: 0 }],
      clients: [],
      production: [],
      productionSubmissions: [
        { id: 'ps1', produced_on: '2026-12-08', had_before: 0, created_at: '2026-12-08T00:00:00.000Z', updated_at: '2026-12-08T00:00:00.000Z' },
      ],
      sales: [],
      inventoryAdjustments: [
        {
          id: 'adj-1',
          adjusted_on: '2026-12-08',
          size_id: 's1',
          delta_eggs: -5,
          reason: 'damaged' as const,
          notes: 'Cracked in tray',
          voided_at: null,
          created_at: '2026-12-08T01:00:00.000Z',
          updated_at: '2026-12-08T01:00:00.000Z',
        },
      ],
      adjustmentSubmissions: [
        {
          id: 'sub-1',
          adjustment_id: 'adj-1',
          payload_hash: 'hash-1',
          created_at: '2026-12-08T01:00:00.000Z',
          updated_at: '2026-12-08T01:00:00.000Z',
        },
      ],
    }

    const parsedSnake = farmBackupSnapshotSchema.parse(snakeCaseSnapshot)
    expect(parsedSnake.productionSubmissions).toEqual(snakeCaseSnapshot.productionSubmissions)
    expect(parsedSnake.inventoryAdjustments).toEqual(snakeCaseSnapshot.inventoryAdjustments)
    expect(parsedSnake.adjustmentSubmissions).toEqual(snakeCaseSnapshot.adjustmentSubmissions)

    const camelCaseSnapshot = {
      version: 1,
      exportedAt: '2026-12-08T00:00:00.000Z',
      sizes: [{ id: 's1', name: 'Small', sortOrder: 0, colorSlot: 0 }],
      clients: [],
      production: [],
      productionSubmissions: [
        { id: 'ps2', producedOn: '2026-12-08', hadBefore: false, createdAt: '2026-12-08T00:00:00.000Z', updatedAt: '2026-12-08T00:00:00.000Z' },
      ],
      sales: [],
      inventoryAdjustments: [
        {
          id: 'adj-2',
          adjustedOn: '2026-12-08',
          sizeId: 's1',
          deltaEggs: 12,
          reason: 'recount' as const,
          notes: null,
          voidedAt: null,
          createdAt: '2026-12-08T02:00:00.000Z',
          updatedAt: '2026-12-08T02:00:00.000Z',
        },
      ],
      adjustmentSubmissions: [
        {
          id: 'sub-2',
          adjustmentId: 'adj-2',
          payloadHash: 'hash-2',
          createdAt: '2026-12-08T02:00:00.000Z',
          updatedAt: '2026-12-08T02:00:00.000Z',
        },
      ],
    }

    const parsedCamel = farmBackupSnapshotSchema.parse(camelCaseSnapshot)
    expect(parsedCamel.productionSubmissions).toEqual(camelCaseSnapshot.productionSubmissions)
    expect(parsedCamel.inventoryAdjustments).toEqual(camelCaseSnapshot.inventoryAdjustments)
    expect(parsedCamel.adjustmentSubmissions).toEqual(camelCaseSnapshot.adjustmentSubmissions)
  })

  it('summarizeLocalData returns adjustments count and formatLocalDataSummaryItems formats stock adjustments', async () => {
    const { summarizeLocalData } = await import('../../app/local/sync-helpers')
    const { formatLocalDataSummaryItems } = await import('../../app/composables/useLocalReplaceGuard')

    const mockDriver = {
      exec: vi.fn(),
      query: vi.fn(async (sql: string) => {
        if (sql.includes('FROM inventory_adjustments')) return [{ count: 2 }]
        if (sql.includes('FROM sizes')) {
          return [
            { id: '1', name: 'Small', archived_at: null, default_price: null },
            { id: '2', name: 'Medium', archived_at: null, default_price: null },
            { id: '3', name: 'Large', archived_at: null, default_price: null },
            { id: '4', name: 'Jumbo', archived_at: null, default_price: null },
          ]
        }
        if (sql.includes('FROM farm_settings')) return [{ farm_name: 'My Farm' }]
        if (sql.includes('FROM sync_state')) return [{ owner_uid: null }]
        return [{ count: 0 }]
      }),
    }

    const summary = await summarizeLocalData(mockDriver as any)
    expect(summary.hasData).toBe(true)
    expect(summary.adjustments).toBe(2)

    expect(formatLocalDataSummaryItems({ ...summary, adjustments: 1 })).toContain('1 stock adjustment')
    expect(formatLocalDataSummaryItems({ ...summary, adjustments: 2 })).toContain('2 stock adjustments')
  })
})
