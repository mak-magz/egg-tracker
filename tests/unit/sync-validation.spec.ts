/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, rmSync } from 'node:fs'
import { createClient, type Client as LibSqlClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createDrizzleBackedClient, type TenantMeta } from '../../server/db/adapter'
import * as tenantSchema from '../../server/db/schema/tenant'
import { initTenantDbSchema } from '../../server/db/turso'
import { provisionTenantFarm } from '../../server/services/provision'
import { assertRateLimit, resetRateLimits } from '../../server/utils/rate-limit'
import { farmSnapshotSchema, syncPushRequestSchema } from '../../shared/schemas/sync'

const DB_FILE = 'local-tenant-test-sync-validation.db'

function cleanupFile(file: string) {
  for (const f of [file, `${file}-wal`, `${file}-shm`]) {
    if (existsSync(f)) {
      try {
        rmSync(f, { force: true })
      }
      catch {
        // Ignore delayed Windows file lock cleanup
      }
    }
  }
}

describe('Phase 1.3 Sync Validation, Adapter Hardening & Production Provisioning', () => {
  let client: LibSqlClient
  let drizzleDb: any
  let dynamicMeta: TenantMeta
  let rpcClient: ReturnType<typeof createDrizzleBackedClient>
  const origEnv = { ...process.env }

  beforeAll(async () => {
    cleanupFile(DB_FILE)
    client = createClient({ url: `file:${DB_FILE}` })
    await initTenantDbSchema(client)
    drizzleDb = drizzle(client, { schema: tenantSchema })
    dynamicMeta = {
      tenantId: 'tenant-val-1',
      name: 'Initial Farm',
      eggsPerTray: 30,
      currency: 'PHP',
      deviceId: 'D1',
    }
    rpcClient = createDrizzleBackedClient(drizzleDb, () => dynamicMeta)
  })

  afterEach(() => {
    process.env = { ...origEnv }
    resetRateLimits()
    vi.restoreAllMocks()
  })

  afterAll(() => {
    if (client) client.close()
    cleanupFile(DB_FILE)
  })

  describe('shared/schemas/sync.ts', () => {
    it('accepts all 22 valid mutation types with ISO timestamps', () => {
      const nowIso = new Date().toISOString()
      const validMutations = [
        { id: 'm1', type: 'log_production', occurredAt: nowIso, payload: { submissionId: 's1', date: '2026-11-10', good: [{ sizeId: 'sz-1', eggs: 30 }], rejects: 1 } },
        { id: 'm2', type: 'replace_production_day', occurredAt: nowIso, payload: { date: '2026-11-10', good: [{ sizeId: 'sz-1', eggs: 60 }], rejects: 0 } },
        { id: 'm3', type: 'delete_production_day', occurredAt: nowIso, payload: { date: '2026-11-10' } },
        { id: 'm4', type: 'create_sale', occurredAt: nowIso, payload: { id: 'sal-1', submissionId: 's2', type: 'on_site', saleDate: '2026-11-10', lines: [{ sizeId: 'sz-1', eggs: 30, pricePerTray: 200 }] } },
        { id: 'm5', type: 'update_sale', occurredAt: nowIso, payload: { id: 'sal-1', type: 'on_site', saleDate: '2026-11-10', version: 1, lines: [{ sizeId: 'sz-1', eggs: 30, pricePerTray: 210 }] } },
        { id: 'm6', type: 'void_sale', occurredAt: nowIso, payload: { id: 'sal-1', version: 2 } },
        { id: 'm7', type: 'create_order', occurredAt: nowIso, payload: { id: 'ord-1', submissionId: 's3', clientId: 'c-1', orderDate: '2026-11-10', lines: [{ sizeId: 'sz-1', eggs: 30, pricePerTray: 200 }] } },
        { id: 'm8', type: 'update_order', occurredAt: nowIso, payload: { id: 'ord-1', clientId: 'c-1', orderDate: '2026-11-10', version: 1, lines: [{ sizeId: 'sz-1', eggs: 60, pricePerTray: 200 }] } },
        { id: 'm9', type: 'cancel_order', occurredAt: nowIso, payload: { id: 'ord-1' } },
        { id: 'm10', type: 'close_order', occurredAt: nowIso, payload: { id: 'ord-1', version: 1 } },
        { id: 'm11', type: 'set_order_status', occurredAt: nowIso, payload: { id: 'ord-1', status: 'confirmed' } },
        { id: 'm12', type: 'deliver_order', occurredAt: nowIso, payload: { id: 'ord-1', submissionId: 's4', deliveredDate: '2026-11-10', lines: [{ sizeId: 'sz-1', eggs: 30 }] } },
        { id: 'm13', type: 'add_client', occurredAt: nowIso, payload: { id: 'c-1', submissionId: 's5', name: 'Bakery', phone: null, defaultPrice: 200 } },
        { id: 'm14', type: 'update_client', occurredAt: nowIso, payload: { id: 'c-1', name: 'Bakery 2', version: 1 } },
        { id: 'm15', type: 'archive_client', occurredAt: nowIso, payload: { id: 'c-1' } },
        { id: 'm16', type: 'restore_client', occurredAt: nowIso, payload: { id: 'c-1' } },
        { id: 'm17', type: 'add_size', occurredAt: nowIso, payload: { id: 'sz-1', submissionId: 's6', name: 'XL', defaultPrice: 250 } },
        { id: 'm18', type: 'rename_size', occurredAt: nowIso, payload: { id: 'sz-1', name: 'Extra Large', defaultPrice: 260 } },
        { id: 'm19', type: 'archive_size', occurredAt: nowIso, payload: { id: 'sz-1' } },
        { id: 'm20', type: 'restore_size', occurredAt: nowIso, payload: { id: 'sz-1' } },
        { id: 'm21', type: 'reorder_sizes', occurredAt: nowIso, payload: { order: ['sz-1', 'sz-2'] } },
        { id: 'm22', type: 'update_farm_settings', occurredAt: nowIso, payload: { farmName: 'Updated', eggsPerTray: 24, currency: 'USD' } },
      ]

      const parsed = syncPushRequestSchema.safeParse({ deviceId: 'D1', mutations: validMutations })
      expect(parsed.success).toBe(true)
    })

    it('rejects unknown mutation types, malformed or far-future occurredAt, and out-of-bounds payloads', () => {
      const nowIso = new Date().toISOString()
      const futureIso = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()

      expect(syncPushRequestSchema.safeParse({
        deviceId: 'D1',
        mutations: [{ id: 'm1', type: 'drop_database', occurredAt: nowIso, payload: {} }],
      }).success).toBe(false)

      expect(syncPushRequestSchema.safeParse({
        deviceId: 'D1',
        mutations: [{ id: 'm1', type: 'delete_production_day', occurredAt: 'not-a-timestamp', payload: { date: '2026-11-10' } }],
      }).success).toBe(false)

      expect(syncPushRequestSchema.safeParse({
        deviceId: 'D1',
        mutations: [{ id: 'm1', type: 'delete_production_day', occurredAt: futureIso, payload: { date: '2026-11-10' } }],
      }).success).toBe(false)

      expect(syncPushRequestSchema.safeParse({
        deviceId: 'D1',
        mutations: [{ id: 'm1', type: 'delete_production_day', occurredAt: nowIso, payload: { date: '2026-02-31' } }],
      }).success).toBe(false)

      expect(farmSnapshotSchema.safeParse({
        deviceId: 'D1',
        sizes: [{ id: 's1', name: 'Bad', sortOrder: 0, colorSlot: 0, defaultPrice: -10 }],
      }).success).toBe(false)
    })
  })

  describe('createDrizzleBackedClient dynamic getter, counters, validation & atomic snapshot', () => {
    it('aggregates duplicate prodMap rows, recomputes lineTotals, rolls back failed snapshots, and uses dynamic TenantMeta', async () => {
      // Failing snapshot halfway through (orderLines referencing non-existent orderId FK or bad data? Let's test rollback via simulated FK / error)
      const badOrderLineSnap = {
        deviceId: 'D1',
        farmSettings: { name: 'Should Rollback', eggsPerTray: 24, currency: 'USD' },
        sizes: [{ id: 'sz-rb', name: 'Small', sortOrder: 0, colorSlot: 0, archivedAt: null }],
        orderLines: [{ orderId: 'non-existent-order', sizeId: 'sz-rb', eggs: 24, pricePerTray: 200, lineTotal: 999 }],
      }

      const failRes = await rpcClient.rpc('sync_snapshot', { p_snapshot: badOrderLineSnap })
      expect(failRes.error).not.toBeNull()

      // Verify transaction rolled back farmSettings & sizes cleanly
      const [fsAfterFail] = await drizzleDb.select().from(tenantSchema.farmSettings)
      expect(fsAfterFail?.farmName).toBe('My Farm')
      const [rbSize] = await drizzleDb.select().from(tenantSchema.sizes).where(eq(tenantSchema.sizes.id, 'sz-rb'))
      expect(rbSize).toBeUndefined()

      // Valid snapshot aggregates prodMap (+=) and recomputes lineTotal using eggsPerTray=24 (24/24 * 120 = 120, even if client sent 999)
      const validSnap = {
        deviceId: 'D1',
        farmSettings: { name: 'Dynamic Farm', eggsPerTray: 24, currency: 'PHP' },
        sizes: [{ id: 'sz-s', name: 'Small', sortOrder: 0, colorSlot: 0, archivedAt: null }],
        clients: [{ id: 'cl-1', name: 'Client One', phone: null, defaultPrice: 120, archivedAt: null, version: 1 }],
        production: [
          { id: 'p-1', producedOn: '2026-11-10', sizeId: 'sz-s', quality: 'good', eggs: 24 },
          { id: 'p-2', producedOn: '2026-11-10', sizeId: 'sz-s', quality: 'good', eggs: 48 },
        ],
        orders: [{ id: 'ord-s1', orderNumber: 'D1-0001', clientId: 'cl-1', orderDate: '2026-11-10', status: 'requested', version: 1 }],
        orderLines: [{ orderId: 'ord-s1', sizeId: 'sz-s', eggs: 12, pricePerTray: 120, lineTotal: 9999 }],
        sales: [{ id: 'sal-s1', saleNumber: 'D1-0001', clientId: null, type: 'on_site', saleDate: '2026-11-10', version: 1 }],
        saleLines: [{ saleId: 'sal-s1', sizeId: 'sz-s', eggs: 36, pricePerTray: 120, lineTotal: 9999 }],
      }

      const okRes = await rpcClient.rpc('sync_snapshot', { p_snapshot: validSnap })
      expect(okRes.error).toBeNull()

      const prods = await drizzleDb.select().from(tenantSchema.production)
      expect(prods).toHaveLength(1)
      expect(prods[0].eggs).toBe(72)

      const [ol] = await drizzleDb.select().from(tenantSchema.orderLines).where(eq(tenantSchema.orderLines.orderId, 'ord-s1'))
      expect(ol.lineTotal).toBe(60) // 12 / 24 * 120

      const [sl] = await drizzleDb.select().from(tenantSchema.saleLines).where(eq(tenantSchema.saleLines.saleId, 'sal-s1'))
      expect(sl.lineTotal).toBe(180) // 36 / 24 * 120

      // Dynamic getter reflects live changes to dynamicMeta
      dynamicMeta.eggsPerTray = 12
      dynamicMeta.deviceId = 'D9'
      const saleRes = await rpcClient.rpc('create_sale', {
        p_submission_id: 'sub-dyn-1',
        p_type: 'on_site',
        p_sale_date: '2026-11-10',
        p_size_ids: ['sz-s'],
        p_eggs: [12],
        p_prices: [100],
        p_confirm_shortfall: true,
      })
      expect(saleRes.error).toBeNull()
      expect((saleRes.data as any).sale.saleNumber).toBe('D9-0001')
      expect((saleRes.data as any).sale.saleTotal).toBe(100)
    })

    it('issues distinct sequential numbers under concurrent sale creations', async () => {
      dynamicMeta.deviceId = 'DC'
      const [r1, r2, r3] = await Promise.all([
        rpcClient.rpc('create_sale', {
          p_submission_id: 'sub-conc-1',
          p_type: 'on_site',
          p_sale_date: '2026-11-10',
          p_size_ids: ['sz-s'],
          p_eggs: [10],
          p_prices: [100],
          p_confirm_shortfall: true,
        }),
        rpcClient.rpc('create_sale', {
          p_submission_id: 'sub-conc-2',
          p_type: 'on_site',
          p_sale_date: '2026-11-10',
          p_size_ids: ['sz-s'],
          p_eggs: [10],
          p_prices: [100],
          p_confirm_shortfall: true,
        }),
        rpcClient.rpc('create_sale', {
          p_submission_id: 'sub-conc-3',
          p_type: 'on_site',
          p_sale_date: '2026-11-10',
          p_size_ids: ['sz-s'],
          p_eggs: [10],
          p_prices: [100],
          p_confirm_shortfall: true,
        }),
      ])

      expect(r1.error).toBeNull()
      expect(r2.error).toBeNull()
      expect(r3.error).toBeNull()
      const nums = [r1, r2, r3].map(r => (r.data as any)?.sale?.saleNumber)
      expect(new Set(nums).size).toBe(3)
    })

    it('validates size defaultPrice and rejects malformed sale/order line arrays with TM005 instead of crashing', async () => {
      const badPriceAdd = await rpcClient.rpc('add_size', {
        p_submission_id: 'sub-bad-sz-1',
        p_name: 'BadSize',
        p_default_price: -5,
      })
      expect(badPriceAdd.error?.code).toBe('TM005')

      const badDecimalsAdd = await rpcClient.rpc('add_size', {
        p_submission_id: 'sub-bad-sz-2',
        p_name: 'BadDecSize',
        p_default_price: 100.123,
      })
      expect(badDecimalsAdd.error?.code).toBe('TM005')

      const badRename = await rpcClient.rpc('rename_size', {
        p_size_id: 'sz-s',
        p_name: 'Small',
        p_default_price: 0,
      })
      expect(badRename.error?.code).toBe('TM005')

      const badSale = await rpcClient.rpc('create_sale', {
        p_submission_id: 'sub-bad-sale',
        p_type: 'on_site',
        p_sale_date: '2026-11-10',
        p_size_ids: null,
        p_eggs: [10],
        p_prices: [Number.NaN],
      })
      expect(badSale.error?.code).toBe('TM005')
    })

    it('records per-mutation deviceId in sync_push change_log', async () => {
      const pushRes = await rpcClient.rpc('sync_push', {
        p_device_id: 'BATCH-DEV',
        p_mutations: [
          {
            id: 'mut-dev-override',
            deviceId: 'MUT-DEV-7',
            type: 'add_size',
            occurredAt: new Date().toISOString(),
            payload: { id: 'sz-dev7', submissionId: 'sub-dev7', name: 'Jumbo7', defaultPrice: 300 },
          },
        ],
      })
      expect(pushRes.error).toBeNull()
      const logs = await drizzleDb.select().from(tenantSchema.changeLog).where(eq(tenantSchema.changeLog.entityId, 'sz-dev7'))
      expect(logs[0].deviceId).toBe('MUT-DEV-7')
    })
  })

  describe('Production provisioning fail-closed & rate-limit window', () => {
    it('fails closed with 503 in production when Turso creds are missing or token minting fails with compensating DELETE', async () => {
      const prodControlFile = 'local-control-prod-test.db'
      cleanupFile(prodControlFile)
      process.env.NUXT_TURSO_CONTROL_URL = `file:${prodControlFile}`
      process.env.NODE_ENV = 'production'
      delete process.env.TURSO_API_TOKEN
      delete process.env.TURSO_ORG

      try {
        await expect(provisionTenantFarm({
          farmName: 'Prod Farm',
          ownerEmail: 'p@farm.com',
          ownerUid: 'prod-u1',
        })).rejects.toMatchObject({ statusCode: 503 })

        // Now configure Turso creds, simulate DB create OK -> token mint 500 -> verify DELETE compensating call
        process.env.TURSO_API_TOKEN = 'turso_pat_fake_platform_token'
        process.env.TURSO_ORG = 'tamago-org'

        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
          const u = String(url)
          const method = init?.method ?? 'GET'
          if (u.endsWith('/databases') && method === 'POST') {
            return new Response(JSON.stringify({ database: { Hostname: 'tamago-test.turso.io' } }), { status: 200 })
          }
          if (u.endsWith('/auth/tokens') && method === 'POST') {
            return new Response('secret-internal-error-body', { status: 500 })
          }
          if (method === 'DELETE') {
            return new Response('', { status: 200 })
          }
          return new Response('{}', { status: 404 })
        })

        await expect(provisionTenantFarm({
          farmName: 'Prod Farm 2',
          ownerEmail: 'p2@farm.com',
          ownerUid: 'prod-u2',
        })).rejects.toMatchObject({ statusCode: 503 })

        expect(fetchSpy).toHaveBeenCalledWith(
          expect.stringContaining('/organizations/tamago-org/databases/tamago-'),
          expect.objectContaining({ method: 'DELETE' }),
        )
      }
      finally {
        cleanupFile(prodControlFile)
      }
    })

    it('enforces sliding-window rate limits and expires old entries after windowMs', () => {
      const t0 = 1_000_000
      assertRateLimit('k1', 2, 1000, t0)
      assertRateLimit('k1', 2, 1000, t0 + 100)
      expect(() => assertRateLimit('k1', 2, 1000, t0 + 500)).toThrowError()
      // After window elapses past first timestamp
      expect(() => assertRateLimit('k1', 2, 1000, t0 + 1001)).not.toThrow()
    })
  })
})
