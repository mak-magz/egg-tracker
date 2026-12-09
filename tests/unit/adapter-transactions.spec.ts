/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, rmSync } from 'node:fs'
import { createClient, type Client as LibSqlClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createDrizzleBackedClient } from '../../server/db/adapter'
import * as tenantSchema from '../../server/db/schema/tenant'
import { initTenantDbSchema, TENANT_SCHEMA_USER_VERSION } from '../../server/db/turso'

const DB_FILE = 'local-tenant-test-adapter-tx.db'

describe('Adapter Multi-Step Transaction Atomicity & Schema v4', () => {
  let client: LibSqlClient
  let drizzleDb: any
  let adapter: ReturnType<typeof createDrizzleBackedClient>
  let sizeId: string
  let clientId: string

  const tenantMeta = {
    tenantId: 'test-adapter-tx',
    name: 'Tx Test Farm',
    eggsPerTray: 30,
    currency: 'PHP',
    deviceId: 'D1',
  }

  beforeAll(async () => {
    for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) {
      if (existsSync(f)) rmSync(f, { force: true })
    }
    client = createClient({ url: `file:${DB_FILE}` })
    await initTenantDbSchema(client)
    drizzleDb = drizzle(client, { schema: tenantSchema })
    adapter = createDrizzleBackedClient(drizzleDb, tenantMeta)

    const sizes = await drizzleDb.select().from(tenantSchema.sizes)
    sizeId = sizes[0].id

    const addClientRes = await adapter.rpc('add_client', {
      p_submission_id: 'sub-client-tx-1',
      p_name: 'Tx Test Client',
      p_phone: '09171234567',
      p_default_price: 200,
    })
    expect(addClientRes.error).toBeNull()
    clientId = (addClientRes.data as any).clientId

    const prodRes = await adapter.rpc('log_production', {
      p_submission_id: 'sub-prod-tx-1',
      p_day: '2026-04-01',
      p_size_ids: [sizeId],
      p_eggs: [300],
      p_rejects: 0,
    })
    expect(prodRes.error).toBeNull()
  })

  afterAll(() => {
    if (client) client.close()
    for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) {
      if (existsSync(f)) {
        try {
          rmSync(f, { force: true })
        }
        catch {
          // ignore Windows file lock
        }
      }
    }
  })

  it('includes owner_uid column on sync_state at TENANT_SCHEMA_USER_VERSION', async () => {
    const rs = await client.execute('PRAGMA table_info(sync_state)')
    const cols = rs.rows.map(r => String(r.name))
    expect(cols).toContain('owner_uid')
    expect(TENANT_SCHEMA_USER_VERSION).toBeGreaterThanOrEqual(4)
  })

  it('rolls back deliver_order atomically when updating order status fails after inserting sale', async () => {
    const orderRes = await adapter.rpc('create_order', {
      p_submission_id: 'sub-order-tx-1',
      p_client_id: clientId,
      p_order_date: '2026-04-01',
      p_wanted_by: '2026-04-02',
      p_size_ids: [sizeId],
      p_eggs: [60],
      p_prices: [200],
    })
    expect(orderRes.error).toBeNull()
    const orderId = (orderRes.data as any).order.id

    const origTx = drizzleDb.transaction.bind(drizzleDb)
    const txSpy = vi.spyOn(drizzleDb, 'transaction').mockImplementation(async (cb: any) => {
      return await origTx(async (tx: any) => {
        const origUpdate = tx.update.bind(tx)
        tx.update = (table: any) => {
          if (table === tenantSchema.orders) {
            throw new Error('simulated failure updating order')
          }
          return origUpdate(table)
        }
        return await cb(tx)
      })
    })

    try {
      const delivRes = await adapter.rpc('deliver_order', {
        p_submission_id: 'sub-deliver-fail-1',
        p_order_id: orderId,
        p_delivered_date: '2026-04-01',
        p_size_ids: [sizeId],
        p_eggs: [30],
        p_confirm_shortfall: false,
      })
      expect(delivRes.error?.code).toBe('XX000')
      expect(txSpy).toHaveBeenCalledTimes(1)
    }
    finally {
      txSpy.mockRestore()
    }

    const salesForOrder = await drizzleDb.select().from(tenantSchema.sales).where(eq(tenantSchema.sales.orderId, orderId))
    expect(salesForOrder).toHaveLength(0)

    const [sub] = await drizzleDb.select().from(tenantSchema.saleSubmissions).where(eq(tenantSchema.saleSubmissions.id, 'sub-deliver-fail-1'))
    expect(sub).toBeUndefined()

    const [ord] = await drizzleDb.select().from(tenantSchema.orders).where(eq(tenantSchema.orders.id, orderId))
    expect(ord.status).toBe('requested')
    expect(ord.version).toBe(1)
  })

  it('rolls back update_sale atomically when updating sale header fails after deleting sale_lines', async () => {
    const createRes = await adapter.rpc('create_sale', {
      p_submission_id: 'sub-sale-tx-1',
      p_type: 'on_site',
      p_sale_date: '2026-04-01',
      p_size_ids: [sizeId],
      p_eggs: [30],
      p_prices: [210],
      p_client_id: null,
      p_confirm_shortfall: false,
    })
    expect(createRes.error).toBeNull()
    const saleId = (createRes.data as any).sale.id

    const origTx = drizzleDb.transaction.bind(drizzleDb)
    const txSpy = vi.spyOn(drizzleDb, 'transaction').mockImplementation(async (cb: any) => {
      return await origTx(async (tx: any) => {
        const origUpdate = tx.update.bind(tx)
        tx.update = (table: any) => {
          if (table === tenantSchema.sales) {
            throw new Error('simulated failure updating sale header')
          }
          return origUpdate(table)
        }
        return await cb(tx)
      })
    })

    try {
      const updRes = await adapter.rpc('update_sale', {
        p_sale_id: saleId,
        p_version: 1,
        p_type: 'on_site',
        p_sale_date: '2026-04-01',
        p_size_ids: [sizeId],
        p_eggs: [60],
        p_prices: [220],
        p_client_id: null,
        p_confirm_shortfall: false,
      })
      expect(updRes.error?.code).toBe('XX000')
      expect(txSpy).toHaveBeenCalledTimes(1)
    }
    finally {
      txSpy.mockRestore()
    }

    const lines = await drizzleDb.select().from(tenantSchema.saleLines).where(eq(tenantSchema.saleLines.saleId, saleId))
    expect(lines).toHaveLength(1)
    expect(lines[0].eggs).toBe(30)
    expect(lines[0].pricePerTray).toBe(210)

    const [sale] = await drizzleDb.select().from(tenantSchema.sales).where(eq(tenantSchema.sales.id, saleId))
    expect(sale.version).toBe(1)
  })

  it('wraps sync_push mutation + change_log in a single transaction and rolls back both on change_log failure', async () => {
    const saleId = 'sale-sync-fail-1'
    const origTx = drizzleDb.transaction.bind(drizzleDb)
    const txSpy = vi.spyOn(drizzleDb, 'transaction').mockImplementation(async (cb: any) => {
      return await origTx(async (tx: any) => {
        const origInsert = tx.insert.bind(tx)
        tx.insert = (table: any) => {
          if (table === tenantSchema.changeLog) {
            throw new Error('simulated change_log failure')
          }
          return origInsert(table)
        }
        return await cb(tx)
      })
    })

    try {
      const pushRes = await adapter.rpc('sync_push', {
        p_device_id: 'D1',
        p_mutations: [
          {
            id: 'mut-fail-1',
            type: 'create_sale',
            occurredAt: '2026-04-01T10:00:00.000Z',
            payload: {
              id: saleId,
              submissionId: 'sub-sync-fail-1',
              type: 'on_site',
              saleDate: '2026-04-01',
              sizeIds: [sizeId],
              eggs: [30],
              prices: [200],
              clientId: null,
              confirmShortfall: false,
            },
          },
        ],
      })
      expect(pushRes.error).toBeNull()
      const results = (pushRes.data as any).results
      expect(results).toHaveLength(1)
      expect(results[0].status).toBe('rejected')
      // Single transaction per mutation (no nested transaction calls)
      expect(txSpy).toHaveBeenCalledTimes(1)
    }
    finally {
      txSpy.mockRestore()
    }

    const [sale] = await drizzleDb.select().from(tenantSchema.sales).where(eq(tenantSchema.sales.id, saleId))
    expect(sale).toBeUndefined()

    const lines = await drizzleDb.select().from(tenantSchema.saleLines).where(eq(tenantSchema.saleLines.saleId, saleId))
    expect(lines).toHaveLength(0)

    const logs = await drizzleDb.select().from(tenantSchema.changeLog).where(eq(tenantSchema.changeLog.entityId, saleId))
    expect(logs).toHaveLength(0)

    const rejs = await drizzleDb.select().from(tenantSchema.syncRejections).where(eq(tenantSchema.syncRejections.mutationId, 'mut-fail-1'))
    expect(rejs).toHaveLength(1)
  })

  it('skips drizzleDb.transaction when isInTransaction() returns true (OPFS worker mode)', async () => {
    const extAdapter = createDrizzleBackedClient(
      drizzleDb as any,
      () => ({
        tenantId: 't-tx-test',
        name: 'Tx Farm',
        eggsPerTray: 30,
        currency: 'PHP',
      }),
      { isInTransaction: () => true },
    )

    const txSpy = vi.spyOn(drizzleDb, 'transaction')
    try {
      const res = await extAdapter.rpc('log_production', {
        p_submission_id: 'sub-ext-tx-1',
        p_day: '2026-04-01',
        p_size_ids: [sizeId],
        p_eggs: [30],
        p_rejects: 0,
      })
      expect(res.error).toBeNull()
      expect(txSpy).not.toHaveBeenCalled()
    }
    finally {
      txSpy.mockRestore()
    }
  })
})
