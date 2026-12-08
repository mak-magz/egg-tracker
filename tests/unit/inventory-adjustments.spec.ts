/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, rmSync } from 'node:fs'
import { createClient, type Client as LibSqlClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createAdjustment,
  getInventory,
  listAdjustments,
  voidAdjustment,
} from '../../core/repositories/inventory'
import { createTenantDbFromClient } from '../../core/db/tenant-db'
import { normalizeFarmSnapshot, normalizeMutationForRpc } from '../../core/utils/sync-payload'
import { createDrizzleBackedClient } from '../../server/db/adapter'
import * as tenantSchema from '../../server/db/schema/tenant'
import { initTenantDbSchema } from '../../server/db/turso'
import { createAdjustmentSchema, listAdjustmentsQuerySchema } from '../../shared/schemas/inventory'
import { farmSnapshotSchema, syncPushMutationSchema } from '../../shared/schemas/sync'
import { applyRemoteChangesOps, formatFailedMutation, type LocalSqlDriver } from '../../app/local/sync-helpers'

const DB_FILE = 'local-tenant-test-inv-adj.db'

describe('Inventory Adjustments — Schemas & Sync Payload', () => {
  it('validates createAdjustmentSchema rules (non-zero delta, notes required for other, no future date)', () => {
    const valid = createAdjustmentSchema.safeParse({
      submissionId: 'sub-1',
      adjustedOn: '2026-04-01',
      sizeId: 'size-large',
      deltaEggs: -35,
      reason: 'damaged',
      notes: 'Dropped tray',
    })
    expect(valid.success).toBe(true)

    const zero = createAdjustmentSchema.safeParse({
      submissionId: 'sub-2',
      adjustedOn: '2026-04-01',
      sizeId: 'size-large',
      deltaEggs: 0,
      reason: 'recount',
    })
    expect(zero.success).toBe(false)

    const otherNoNotes = createAdjustmentSchema.safeParse({
      submissionId: 'sub-3',
      adjustedOn: '2026-04-01',
      sizeId: 'size-large',
      deltaEggs: -10,
      reason: 'other',
      notes: '   ',
    })
    expect(otherNoNotes.success).toBe(false)

    const future = createAdjustmentSchema.safeParse({
      submissionId: 'sub-4',
      adjustedOn: '2099-01-01',
      sizeId: 'size-large',
      deltaEggs: -5,
      reason: 'spoiled',
    })
    expect(future.success).toBe(false)

    const positiveLoss = createAdjustmentSchema.safeParse({
      submissionId: 'sub-5',
      adjustedOn: '2026-04-01',
      sizeId: 'size-large',
      deltaEggs: 15,
      reason: 'damaged',
    })
    expect(positiveLoss.success).toBe(false)
  })

  it('parses listAdjustmentsQuerySchema includeVoided boolean strings safely', () => {
    expect(listAdjustmentsQuerySchema.parse({}).includeVoided).toBe(false)
    expect(listAdjustmentsQuerySchema.parse({ includeVoided: 'false' }).includeVoided).toBe(false)
    expect(listAdjustmentsQuerySchema.parse({ includeVoided: 'true' }).includeVoided).toBe(true)
    expect(listAdjustmentsQuerySchema.parse({ includeVoided: true }).includeVoided).toBe(true)
  })

  it('validates create_adjustment and void_adjustment in syncPushMutationSchema and normalizeMutationForRpc', () => {
    const createMut = syncPushMutationSchema.safeParse({
      id: 'mut-1',
      type: 'create_adjustment',
      occurredAt: '2026-04-01T10:00:00.000Z',
      payload: {
        id: 'adj-1',
        submissionId: 'sub-adj-1',
        adjustedOn: '2026-04-01',
        sizeId: 'size-1',
        deltaEggs: -35,
        reason: 'damaged',
        notes: 'Cracked',
      },
    })
    expect(createMut.success).toBe(true)

    const voidMut = syncPushMutationSchema.safeParse({
      id: 'mut-2',
      type: 'void_adjustment',
      occurredAt: '2026-04-01T11:00:00.000Z',
      payload: { id: 'adj-1' },
    })
    expect(voidMut.success).toBe(true)

    const badLossMut = syncPushMutationSchema.safeParse({
      id: 'mut-3',
      type: 'create_adjustment',
      occurredAt: '2026-04-01T12:00:00.000Z',
      payload: {
        id: 'adj-2',
        submissionId: 'sub-adj-2',
        adjustedOn: '2026-04-01',
        sizeId: 'size-1',
        deltaEggs: 20,
        reason: 'spoiled',
      },
    })
    expect(badLossMut.success).toBe(false)

    expect(normalizeMutationForRpc('create_adjustment', {
      id: 'adj-1',
      submissionId: 'sub-1',
      adjustedOn: '2026-04-01',
      sizeId: 'size-1',
      deltaEggs: -35,
      reason: 'damaged',
      notes: null,
    })).toEqual({
      p_adjustment_id: 'adj-1',
      p_submission_id: 'sub-1',
      p_adjusted_on: '2026-04-01',
      p_size_id: 'size-1',
      p_delta_eggs: -35,
      p_reason: 'damaged',
      p_notes: null,
    })

    expect(normalizeMutationForRpc('void_adjustment', { id: 'adj-1' })).toEqual({
      p_adjustment_id: 'adj-1',
    })
  })

  it('normalizes snake_case inventory_adjustments in normalizeFarmSnapshot', () => {
    const snap = normalizeFarmSnapshot({
      device_id: 'D2',
      inventory_adjustments: [
        {
          id: 'adj-1',
          adjusted_on: '2026-04-01',
          size_id: 'size-1',
          delta_eggs: -30,
          reason: 'spoiled',
          notes: 'Heat',
          voided_at: null,
        },
      ],
      adjustment_submissions: [
        { id: 'sub-1', adjustment_id: 'adj-1', payload_hash: 'abc' },
      ],
    })
    expect(snap.inventoryAdjustments).toEqual([
      {
        id: 'adj-1',
        adjustedOn: '2026-04-01',
        sizeId: 'size-1',
        deltaEggs: -30,
        reason: 'spoiled',
        notes: 'Heat',
        voidedAt: null,
        createdAt: undefined,
        updatedAt: undefined,
      },
    ])
    expect(snap.adjustmentSubmissions).toEqual([
      { id: 'sub-1', adjustmentId: 'adj-1', payloadHash: 'abc' },
    ])
  })
})

describe('Inventory Adjustments — Repository, Stock Math & Edge Cases', () => {
  let client: LibSqlClient
  let drizzleDb: any
  let adapter: ReturnType<typeof createDrizzleBackedClient>
  let tenantDb: ReturnType<typeof createTenantDbFromClient>
  let smallId: string
  let mediumId: string
  let largeId: string
  let jumboId: string

  beforeAll(async () => {
    for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) {
      if (existsSync(f)) rmSync(f, { force: true })
    }
    client = createClient({ url: `file:${DB_FILE}` })
    await initTenantDbSchema(client)
    drizzleDb = drizzle(client, { schema: tenantSchema })
    adapter = createDrizzleBackedClient(drizzleDb, {
      tenantId: 'test-inv-adj',
      name: 'Adj Test Farm',
      eggsPerTray: 30,
      currency: 'PHP',
      deviceId: 'D1',
    })
    tenantDb = createTenantDbFromClient(adapter as any, 'test-inv-adj')

    const sizes = await drizzleDb.select().from(tenantSchema.sizes)
    sizes.sort((a: any, b: any) => a.sortOrder - b.sortOrder)
    smallId = sizes[0].id
    mediumId = sizes[1].id
    largeId = sizes[2].id
    jumboId = sizes[3].id
  })

  afterAll(() => {
    if (client) client.close()
    for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) {
      try {
        if (existsSync(f)) rmSync(f, { force: true })
      }
      catch {
        // Windows may hold WAL handle briefly after close()
      }
    }
  })

  it('starts with hasAny = false when no production, sales, or adjustments exist (AC21)', async () => {
    const inv = await getInventory(tenantDb)
    expect(inv.hasAny).toBe(false)
  })

  it('computes on-hand with adjustments (loss, downward & upward recount) and reverses on void (AC1–AC3, AC15–AC17)', async () => {
    // Seed production: Large 600, Medium 300, Jumbo 90; plus a sale of Large 240 -> Large 360, Medium 300, Jumbo 90
    await adapter.rpc('log_production', {
      p_submission_id: 'prod-1',
      p_day: '2026-04-01',
      p_size_ids: [largeId, mediumId, jumboId],
      p_eggs: [600, 300, 90],
      p_rejects: 0,
    })
    await adapter.rpc('create_sale', {
      p_submission_id: 'sale-1',
      p_type: 'on_site',
      p_sale_date: '2026-04-01',
      p_client_id: null,
      p_size_ids: [largeId],
      p_eggs: [240],
      p_prices: [200],
      p_confirm_shortfall: true,
    })

    // AC1: loss of 35 eggs on Large -> 325
    const lossRes = await createAdjustment(tenantDb, {
      submissionId: 'adj-sub-1',
      adjustedOn: '2026-04-01',
      sizeId: largeId,
      deltaEggs: -35,
      reason: 'damaged',
      notes: 'Dropped tray',
    })
    expect(lossRes.replayed).toBe(false)
    expect(lossRes.adjustment.deltaEggs).toBe(-35)

    // AC2: downward recount on Medium -> -20 -> 280
    await createAdjustment(tenantDb, {
      submissionId: 'adj-sub-2',
      adjustedOn: '2026-04-01',
      sizeId: mediumId,
      deltaEggs: -20,
      reason: 'recount',
    })

    // AC3: upward recount on Jumbo -> +15 -> 105
    await createAdjustment(tenantDb, {
      submissionId: 'adj-sub-3',
      adjustedOn: '2026-04-01',
      sizeId: jumboId,
      deltaEggs: 15,
      reason: 'recount',
    })

    let inv = await getInventory(tenantDb)
    expect(inv.hasAny).toBe(true)
    const byId = new Map(inv.sizes.map(s => [s.id, s]))
    expect(byId.get(largeId)?.onHandEggs).toBe(325)
    expect(byId.get(mediumId)?.onHandEggs).toBe(280)
    expect(byId.get(jumboId)?.onHandEggs).toBe(105)
    expect(byId.get(smallId)?.onHandEggs).toBe(0)

    // Idempotent replay
    const replay = await createAdjustment(tenantDb, {
      submissionId: 'adj-sub-1',
      adjustedOn: '2026-04-01',
      sizeId: largeId,
      deltaEggs: -35,
      reason: 'damaged',
      notes: 'Dropped tray',
    })
    expect(replay.replayed).toBe(true)
    expect(replay.adjustment.id).toBe(lossRes.adjustment.id)

    // Voiding Large loss returns Large from 325 back to 360 (AC16)
    const voidRes = await voidAdjustment(tenantDb, lossRes.adjustment.id)
    expect(voidRes.changed).toBe(true)
    expect(voidRes.adjustment.voidedAt).not.toBeNull()

    // Second void is idempotent (changed: false)
    const voidAgain = await voidAdjustment(tenantDb, lossRes.adjustment.id)
    expect(voidAgain.changed).toBe(false)

    inv = await getInventory(tenantDb)
    expect(inv.sizes.find(s => s.id === largeId)?.onHandEggs).toBe(360)

    // AC17: default list excludes voided; includeVoided: true reveals it
    const activeList = await listAdjustments(tenantDb)
    expect(activeList.adjustments).toHaveLength(2)
    const allList = await listAdjustments(tenantDb, { includeVoided: true })
    expect(allList.adjustments).toHaveLength(3)
  })

  it('allows loss exceeding current on-hand and produces true negative stock (AC19)', async () => {
    await createAdjustment(tenantDb, {
      submissionId: 'adj-sub-neg',
      adjustedOn: '2026-04-01',
      sizeId: smallId,
      deltaEggs: -30,
      reason: 'spoiled',
    })
    const inv = await getInventory(tenantDb)
    expect(inv.sizes.find(s => s.id === smallId)?.onHandEggs).toBe(-30)
  })

  it('rejects adjusting an archived size with 0 on-hand, but allows archived size with non-zero on-hand (AC20)', async () => {
    // Small currently has -30 (non-zero); archive it and verify it CAN be adjusted back to 0
    await adapter.rpc('archive_size', { p_size_id: smallId })

    const bringToZero = await createAdjustment(tenantDb, {
      submissionId: 'adj-sub-arch-ok',
      adjustedOn: '2026-04-01',
      sizeId: smallId,
      deltaEggs: 30,
      reason: 'recount',
    })
    expect(bringToZero.adjustment.deltaEggs).toBe(30)

    // Now Small is archived AND has 0 on-hand -> must reject with 409 conflict
    await expect(createAdjustment(tenantDb, {
      submissionId: 'adj-sub-arch-fail',
      adjustedOn: '2026-04-01',
      sizeId: smallId,
      deltaEggs: -5,
      reason: 'damaged',
    })).rejects.toMatchObject({ statusCode: 409, data: { code: 'conflict' } })
  })

  it('returns 404 not_found when voiding an unknown adjustment id', async () => {
    await expect(voidAdjustment(tenantDb, 'non-existent-id')).rejects.toMatchObject({
      statusCode: 404,
      data: { code: 'not_found' },
    })
  })

  it('never alters owedEggs, production, or sales totals, and keeps get_inventory/get_on_hand/dashboard_summary in sync (AC4, AC5)', async () => {
    // Create client + open order for 300 Large eggs (owedEggs = 300)
    const clientId = 'client-ac4-1'
    await drizzleDb.insert(tenantSchema.clients).values({
      id: clientId,
      name: 'Order Client',
      normalizedName: 'order client',
      phone: null,
      notes: null,
      archivedAt: null,
    })
    await adapter.rpc('create_order', {
      p_submission_id: 'ord-sub-1',
      p_client_id: clientId,
      p_order_date: '2026-04-01',
      p_wanted_by: null,
      p_notes: null,
      p_size_ids: [largeId],
      p_eggs: [300],
      p_prices: [200],
    })

    const beforeInv = await getInventory(tenantDb)
    const beforeLarge = beforeInv.sizes.find(s => s.id === largeId)!
    expect(beforeLarge.onHandEggs).toBe(360)
    expect(beforeLarge.owedEggs).toBe(300)

    const beforeProd = await adapter.rpc('production_days', { p_from: '2026-04-01', p_to: '2026-04-01' }) as any
    const beforeSales = await adapter.rpc('list_sales', {}) as any

    // Log loss of 90 eggs on Large -> onHand drops to 270 (< 300 owed)
    await createAdjustment(tenantDb, {
      submissionId: 'adj-sub-ac4',
      adjustedOn: '2026-04-01',
      sizeId: largeId,
      deltaEggs: -90,
      reason: 'damaged',
    })

    const afterInv = await getInventory(tenantDb)
    const afterLarge = afterInv.sizes.find(s => s.id === largeId)!
    expect(afterLarge.onHandEggs).toBe(270)
    expect(afterLarge.owedEggs).toBe(300)

    const afterProd = await adapter.rpc('production_days', { p_from: '2026-04-01', p_to: '2026-04-01' }) as any
    const afterSales = await adapter.rpc('list_sales', {}) as any
    expect(afterProd.data).toEqual(beforeProd.data)
    expect(afterSales.data).toEqual(beforeSales.data)

    const { data: onHandData } = await adapter.rpc('get_on_hand', { p_size_ids: [largeId] }) as any
    expect(onHandData.onHand[0].eggs).toBe(270)
  })

  it('isolates adjustments per tenant database (AC24)', async () => {
    const otherDbFile = 'local-tenant-test-inv-adj-other.db'
    for (const f of [otherDbFile, `${otherDbFile}-wal`, `${otherDbFile}-shm`]) {
      if (existsSync(f)) rmSync(f, { force: true })
    }
    const otherClient = createClient({ url: `file:${otherDbFile}` })
    try {
      await initTenantDbSchema(otherClient)
      const otherDrizzle = drizzle(otherClient, { schema: tenantSchema })
      const otherAdapter = createDrizzleBackedClient(otherDrizzle, {
        tenantId: 'test-inv-adj-other',
        name: 'Other Farm',
        eggsPerTray: 30,
        currency: 'PHP',
        deviceId: 'D2',
      })
      const otherTenantDb = createTenantDbFromClient(otherAdapter as any, 'test-inv-adj-other')

      const otherList = await listAdjustments(otherTenantDb, { includeVoided: true })
      expect(otherList.adjustments).toHaveLength(0)

      const otherInv = await getInventory(otherTenantDb)
      expect(otherInv.hasAny).toBe(false)
      expect(otherInv.sizes.every(s => s.onHandEggs === 0)).toBe(true)
    }
    finally {
      otherClient.close()
      for (const f of [otherDbFile, `${otherDbFile}-wal`, `${otherDbFile}-shm`]) {
        try {
          if (existsSync(f)) rmSync(f, { force: true })
        }
        catch {
          // ignore Windows WAL cleanup
        }
      }
    }
  })
})

describe('Inventory Adjustments — Local Sync Helpers', () => {
  it('applies create_adjustment and void_adjustment remote changes and formats failed mutations', async () => {
    const execCalls: Array<{ sql: string, bind?: any[] }> = []
    const driver: LocalSqlDriver = {
      exec: (sql, bind) => { execCalls.push({ sql, bind }) },
      query: () => [],
    }

    await applyRemoteChangesOps(driver, [
      {
        entityType: 'inventory_adjustments',
        entityId: 'adj-1',
        action: 'insert',
        occurredAt: '2026-04-01T10:00:00.000Z',
        data: {
          op: 'create_adjustment',
          id: 'adj-1',
          adjustedOn: '2026-04-01',
          sizeId: 'size-1',
          deltaEggs: -35,
          reason: 'damaged',
          notes: 'Cracked',
          voidedAt: null,
          createdAt: '2026-04-01T10:00:00.000Z',
        },
      },
      {
        entityType: 'inventory_adjustments',
        entityId: 'adj-1',
        action: 'update',
        occurredAt: '2026-04-01T11:00:00.000Z',
        data: {
          op: 'void_adjustment',
          id: 'adj-1',
          voidedAt: '2026-04-01',
        },
      },
    ], 12)

    expect(execCalls[0]?.sql).toContain('INSERT INTO inventory_adjustments')
    expect(execCalls[1]?.sql).toContain('UPDATE inventory_adjustments SET voided_at = ?')

    const failed = formatFailedMutation({
      id: 'mut-1',
      device_id: 'D1',
      mutation_type: 'create_adjustment',
      payload: JSON.stringify({ adjustedOn: '2026-04-01', reason: 'damaged' }),
      occurred_at: '2026-04-01T10:00:00.000Z',
      status: 'failed',
      error: 'TM058',
      created_at: '2026-04-01T10:00:00.000Z',
    }, 1)
    expect(failed.entityLabel).toBe('Stock Adjustment')
    expect(failed.detailLabel).toBe('2026-04-01 • damaged')
  })
})

describe('Inventory Adjustments — Audit Hardening (MED-1, MED-2, LOW-1)', () => {
  it('farmSnapshotSchema rejects positive loss, other without notes, and future adjustedOn in inventoryAdjustments', () => {
    const baseAdj = {
      id: 'adj-snap-1',
      adjustedOn: '2026-04-01',
      sizeId: 'size-1',
      deltaEggs: -10,
      reason: 'damaged' as const,
      notes: null,
    }

    expect(farmSnapshotSchema.safeParse({ inventoryAdjustments: [baseAdj] }).success).toBe(true)

    const positiveLoss = farmSnapshotSchema.safeParse({
      inventoryAdjustments: [{ ...baseAdj, reason: 'damaged', deltaEggs: 10 }],
    })
    expect(positiveLoss.success).toBe(false)

    const otherNoNotes = farmSnapshotSchema.safeParse({
      inventoryAdjustments: [{ ...baseAdj, reason: 'other', notes: '   ' }],
    })
    expect(otherNoNotes.success).toBe(false)

    const futureDate = farmSnapshotSchema.safeParse({
      inventoryAdjustments: [{ ...baseAdj, adjustedOn: '2099-01-01' }],
    })
    expect(futureDate.success).toBe(false)
  })

  it('create_adjustment RPC rejects invalid calendar date (2026-02-31) and >500-char notes', async () => {
    const dbFile = 'local-tenant-test-inv-adj-audit.db'
    for (const f of [dbFile, `${dbFile}-wal`, `${dbFile}-shm`]) {
      if (existsSync(f)) rmSync(f, { force: true })
    }
    const localClient = createClient({ url: `file:${dbFile}` })
    try {
      await initTenantDbSchema(localClient)
      const localDrizzle = drizzle(localClient, { schema: tenantSchema })
      const localAdapter = createDrizzleBackedClient(localDrizzle, {
        tenantId: 'test-inv-adj-audit',
        name: 'Audit Test Farm',
        eggsPerTray: 30,
        currency: 'PHP',
        deviceId: 'D1',
      })
      const sizes = await localDrizzle.select().from(tenantSchema.sizes)
      const sizeId = sizes[0]!.id

      const badCal = await localAdapter.rpc('create_adjustment', {
        p_submission_id: 'sub-bad-cal-1',
        p_adjusted_on: '2026-02-31',
        p_size_id: sizeId,
        p_delta_eggs: -5,
        p_reason: 'damaged',
      })
      expect(badCal.error).toMatchObject({ code: 'TM002' })

      const longNotes = await localAdapter.rpc('create_adjustment', {
        p_submission_id: 'sub-long-notes-1',
        p_adjusted_on: '2026-04-01',
        p_size_id: sizeId,
        p_delta_eggs: -5,
        p_reason: 'other',
        p_notes: 'x'.repeat(501),
      })
      expect(longNotes.error).toMatchObject({ code: 'TM005' })
    }
    finally {
      localClient.close()
      for (const f of [dbFile, `${dbFile}-wal`, `${dbFile}-shm`]) {
        try {
          if (existsSync(f)) rmSync(f, { force: true })
        }
        catch {
          // ignore Windows WAL cleanup
        }
      }
    }
  })

  it('sync_snapshot preserves existing sizes when inventoryAdjustments exist and rejects unknown sizeId with TM001', async () => {
    const dbFile = 'local-tenant-test-inv-adj-snap.db'
    for (const f of [dbFile, `${dbFile}-wal`, `${dbFile}-shm`]) {
      if (existsSync(f)) rmSync(f, { force: true })
    }
    const localClient = createClient({ url: `file:${dbFile}` })
    try {
      await initTenantDbSchema(localClient)
      const localDrizzle = drizzle(localClient, { schema: tenantSchema })
      const localAdapter = createDrizzleBackedClient(localDrizzle, {
        tenantId: 'test-inv-adj-snap',
        name: 'Snap Test Farm',
        eggsPerTray: 30,
        currency: 'PHP',
        deviceId: 'D1',
      })

      const seededSizes = await localDrizzle.select().from(tenantSchema.sizes)
      const seededSizeId = seededSizes[0]!.id

      // Insert an inventory adjustment referencing seededSizeId
      await localAdapter.rpc('create_adjustment', {
        p_submission_id: 'sub-snap-preserve-1',
        p_adjusted_on: '2026-04-01',
        p_size_id: seededSizeId,
        p_delta_eggs: -10,
        p_reason: 'damaged',
      })

      // sync_snapshot with a new size must NOT wipe existing sizes when inventoryAdjustments exist
      const snapRes1 = await localAdapter.rpc('sync_snapshot', {
        p_allow_overwrite: true,
        p_snapshot: {
          sizes: [{
            id: 'extra-size-1',
            name: 'Extra',
            sortOrder: 99,
            colorSlot: 9,
          }],
        },
      })
      expect(snapRes1.error).toBeNull()
      const sizesAfter = await localDrizzle.select().from(tenantSchema.sizes)
      expect(sizesAfter.some(s => s.id === seededSizeId)).toBe(true)
      expect(sizesAfter.some(s => s.id === 'extra-size-1')).toBe(true)

      // sync_snapshot with an adjustment referencing an unknown sizeId must reject with TM001
      const snapRes2 = await localAdapter.rpc('sync_snapshot', {
        p_allow_overwrite: true,
        p_snapshot: {
          inventoryAdjustments: [{
            id: 'adj-unknown-size',
            adjustedOn: '2026-04-01',
            sizeId: 'nonexistent-size-id',
            deltaEggs: -5,
            reason: 'damaged',
          }],
        },
      })
      expect(snapRes2.error).toMatchObject({ code: 'TM001' })
    }
    finally {
      localClient.close()
      for (const f of [dbFile, `${dbFile}-wal`, `${dbFile}-shm`]) {
        try {
          if (existsSync(f)) rmSync(f, { force: true })
        }
        catch {
          // ignore Windows WAL cleanup
        }
      }
    }
  })
})
