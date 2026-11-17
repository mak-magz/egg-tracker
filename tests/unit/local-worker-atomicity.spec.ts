import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { runSerializedAtomicMutation } from '../../app/local/sync-helpers'
import { groupMutationsByDeviceId, SyncEngine } from '../../app/local/sync'

function createMockLocalWorker(overrides: Record<string, unknown> = {}) {
  return {
    getSyncStatus: vi.fn(async () => ({
      pendingOutboxCount: 0,
      failedOutboxCount: 0,
      needsReconcile: false,
      syncState: {
        device_id: 'device-current',
        status: 'local_only',
        last_pulled_version: 0,
        last_pushed_at: null,
        last_error: null,
      },
    })),
    updateSyncState: vi.fn(async () => {}),
    getPendingMutations: vi.fn(async () => ({ mutations: [] })),
    markMutationsProcessed: vi.fn(async () => {}),
    getLastPulledVersion: vi.fn(async () => ({ lastPulledVersion: 0 })),
    applyRemoteChanges: vi.fn(async () => ({ appliedCount: 0, latestVersion: 0 })),
    reconcileFromSnapshot: vi.fn(async () => {}),
    ...overrides,
  }
}

describe('Local Worker Atomicity & SyncEngine Robustness', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    delete (globalThis as Record<string, unknown>).window
  })

  describe('runSerializedAtomicMutation', () => {
    it('commits BEGIN IMMEDIATE -> fn -> COMMIT on success', async () => {
      const statements: string[] = []
      const driver = {
        exec: vi.fn(async (sql: string) => {
          statements.push(sql)
        }),
      }

      const result = await runSerializedAtomicMutation(driver, async () => {
        statements.push('INSERT domain')
        statements.push('INSERT outbox')
        return 'ok'
      })

      expect(result).toBe('ok')
      expect(statements).toEqual([
        'BEGIN IMMEDIATE;',
        'INSERT domain',
        'INSERT outbox',
        'COMMIT;',
      ])
    })

    it('rolls back entire transaction if outbox insert fails after domain write', async () => {
      const statements: string[] = []
      const driver = {
        exec: vi.fn(async (sql: string) => {
          statements.push(sql)
        }),
      }

      await expect(
        runSerializedAtomicMutation(driver, async () => {
          statements.push('INSERT domain')
          throw new Error('Outbox disk quota exceeded')
        }),
      ).rejects.toThrow('Outbox disk quota exceeded')

      expect(statements).toEqual([
        'BEGIN IMMEDIATE;',
        'INSERT domain',
        'ROLLBACK;',
      ])
    })

    it('serializes concurrent mutations FIFO and keeps queue healthy after failure', async () => {
      const order: string[] = []
      const queue = { tail: Promise.resolve() }
      const driver = {
        exec: vi.fn(async (sql: string) => {
          order.push(sql)
        }),
      }

      const first = runSerializedAtomicMutation(driver, async () => {
        order.push('tx1-start')
        await new Promise(resolve => setTimeout(resolve, 20))
        order.push('tx1-end')
        throw new Error('tx1 failed')
      }, queue)

      const second = runSerializedAtomicMutation(driver, async () => {
        order.push('tx2-work')
        return 42
      }, queue)

      await expect(first).rejects.toThrow('tx1 failed')
      await expect(second).resolves.toBe(42)

      expect(order).toEqual([
        'BEGIN IMMEDIATE;',
        'tx1-start',
        'tx1-end',
        'ROLLBACK;',
        'BEGIN IMMEDIATE;',
        'tx2-work',
        'COMMIT;',
      ])
    })
  })

  describe('groupMutationsByDeviceId', () => {
    it('splits consecutive mutations by deviceId while preserving FIFO order', () => {
      const batches = groupMutationsByDeviceId([
        { id: 'm1', deviceId: 'dev-A' },
        { id: 'm2', deviceId: 'dev-A' },
        { id: 'm3', deviceId: 'dev-B' },
        { id: 'm4', deviceId: 'dev-A' },
        { id: 'm5' },
      ], 'fallback-dev')

      expect(batches).toEqual([
        { deviceId: 'dev-A', mutations: [{ id: 'm1', deviceId: 'dev-A' }, { id: 'm2', deviceId: 'dev-A' }] },
        { deviceId: 'dev-B', mutations: [{ id: 'm3', deviceId: 'dev-B' }] },
        { deviceId: 'dev-A', mutations: [{ id: 'm4', deviceId: 'dev-A' }] },
        { deviceId: 'fallback-dev', mutations: [{ id: 'm5' }] },
      ])
    })
  })

  describe('SyncEngine', () => {
    it('preserves status "syncing" in both state and localWorker.updateSyncState when pendingCount > 0 after push/pull', async () => {
      let pendingCalls = 0
      const worker = createMockLocalWorker({
        getPendingMutations: vi.fn(async () => {
          pendingCalls += 1
          if (pendingCalls === 1) {
            return {
              mutations: [
                {
                  id: 'mut-1',
                  deviceId: 'dev-1',
                  operation: 'create_sale',
                  entityType: 'sales',
                  entityId: 's1',
                  payload: {},
                  createdAt: '2026-11-15T10:00:00Z',
                },
              ],
            }
          }
          return { mutations: [] }
        }),
        // 2 more rows remain in outbox when refreshPendingCount runs after pull
        getSyncStatus: vi.fn(async () => ({
          pendingOutboxCount: 2,
          failedOutboxCount: 0,
          needsReconcile: false,
          syncState: { last_pushed_at: '2026-11-15T10:01:00Z' },
        })),
      })

      const fetchFn = vi.fn(async (url: string) => {
        if (url === '/api/sync/push') {
          return {
            results: [{ id: 'mut-1', status: 'accepted' }],
          }
        }
        if (url.startsWith('/api/sync/pull')) {
          return {
            changes: [],
            latestVersion: 5,
            hasMore: false,
          }
        }
        throw new Error(`Unexpected URL: ${url}`)
      })

      const engine = new SyncEngine({
        // @ts-expect-error partial test double
        localWorker: worker,
        getAuthToken: async () => 'token-123',
        isFree: () => false,
        fetchFn,
      })

      await engine.triggerSync()

      expect(engine.getState().status).toBe('syncing')
      expect(engine.getState().pendingCount).toBe(2)

      const lastUpdateCall = worker.updateSyncState.mock.calls.at(-1)?.[0]
      expect(lastUpdateCall).toMatchObject({
        status: 'syncing',
        lastError: null,
      })

      engine.destroy()
    })

    it('pushes separate batches per mutation deviceId instead of stamping all with mutations[0].deviceId', async () => {
      let pendingCalls = 0
      const worker = createMockLocalWorker({
        getPendingMutations: vi.fn(async () => {
          pendingCalls += 1
          if (pendingCalls === 1) {
            return {
              mutations: [
                {
                  id: 'm1',
                  deviceId: 'dev-old',
                  operation: 'create_client',
                  entityType: 'clients',
                  entityId: 'c1',
                  payload: {},
                  createdAt: '2026-11-15T09:00:00Z',
                },
                {
                  id: 'm2',
                  deviceId: 'dev-new',
                  operation: 'create_client',
                  entityType: 'clients',
                  entityId: 'c2',
                  payload: {},
                  createdAt: '2026-11-15T09:01:00Z',
                },
              ],
            }
          }
          return { mutations: [] }
        }),
      })

      const pushedPayloads: Array<{ deviceId: string, ids: string[] }> = []
      const fetchFn = vi.fn(async (url: string, opts?: { body?: { deviceId: string, mutations: Array<{ id: string }> } }) => {
        if (url === '/api/sync/push' && opts?.body) {
          pushedPayloads.push({
            deviceId: opts.body.deviceId,
            ids: opts.body.mutations.map(m => m.id),
          })
          return {
            results: opts.body.mutations.map(m => ({ id: m.id, status: 'accepted' })),
          }
        }
        return {
          changes: [],
          latestVersion: 2,
          hasMore: false,
        }
      })

      const engine = new SyncEngine({
        // @ts-expect-error partial test double
        localWorker: worker,
        getAuthToken: async () => 'token-123',
        isFree: () => false,
        fetchFn,
      })

      await engine.triggerSync()

      expect(pushedPayloads).toEqual([
        { deviceId: 'dev-old', ids: ['m1'] },
        { deviceId: 'dev-new', ids: ['m2'] },
      ])

      engine.destroy()
    })

    it('serializes reconcileFromCloud with syncCycle via mutex so they never overlap', async () => {
      const events: string[] = []
      let releaseFirstPull!: () => void
      const firstPullGate = new Promise<void>((resolve) => {
        releaseFirstPull = resolve
      })

      const worker = createMockLocalWorker()

      const fetchFn = vi.fn(async (url: string) => {
        if (url.startsWith('/api/sync/pull')) {
          events.push('sync-pull-start')
          await firstPullGate
          events.push('sync-pull-end')
          return {
            changes: [],
            latestVersion: 10,
            hasMore: false,
          }
        }
        if (url === '/api/sync/snapshot') {
          events.push('reconcile-snapshot')
          return {
            snapshot: { farm: { id: 'f1' } },
            latestVersion: 10,
          }
        }
        throw new Error(`Unexpected URL: ${url}`)
      })

      const engine = new SyncEngine({
        // @ts-expect-error partial test double
        localWorker: worker,
        getAuthToken: async () => 'token-123',
        isFree: () => false,
        fetchFn,
      })

      const syncPromise = engine.triggerSync()
      // Let syncCycle enter pullChanges
      await new Promise(resolve => setTimeout(resolve, 10))
      const reconcilePromise = engine.reconcileFromCloud()

      // Before sync pull finishes, reconcile must NOT have started its snapshot fetch
      await new Promise(resolve => setTimeout(resolve, 10))
      expect(events).toEqual(['sync-pull-start'])

      releaseFirstPull()
      await syncPromise
      const reconciled = await reconcilePromise

      expect(reconciled).toBe(true)
      expect(events).toEqual(['sync-pull-start', 'sync-pull-end', 'reconcile-snapshot'])
      expect(worker.reconcileFromSnapshot).toHaveBeenCalledTimes(1)

      engine.destroy()
    })

    it('destroy() removes online/offline listeners, clears timer, and clears subscribers', () => {
      const addEventListener = vi.fn()
      const removeEventListener = vi.fn()
      Object.assign(globalThis, {
        window: {
          addEventListener,
          removeEventListener,
          location: { pathname: '/farm' },
          navigator: { onLine: true },
        },
      })

      const worker = createMockLocalWorker()
      const engine = new SyncEngine({
        // @ts-expect-error partial test double
        localWorker: worker,
        getAuthToken: async () => null,
        isFree: () => true,
        syncIntervalMs: 60_000,
      })

      const listener = vi.fn()
      engine.subscribe(listener)
      engine.start()

      expect(addEventListener).toHaveBeenCalledWith('online', expect.any(Function))
      expect(addEventListener).toHaveBeenCalledWith('offline', expect.any(Function))

      engine.destroy()

      expect(removeEventListener).toHaveBeenCalledWith('online', expect.any(Function))
      expect(removeEventListener).toHaveBeenCalledWith('offline', expect.any(Function))

      // Subscriber notifications should no longer fire after destroy()
      listener.mockClear()
      engine.setState({ status: 'offline' })
      expect(listener).not.toHaveBeenCalled()
    })
  })
})
