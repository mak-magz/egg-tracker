/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, rmSync } from 'node:fs'
import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import verifyInviteHandler from '../../server/api/account/verify-invite.post'
import upgradeHandler from '../../server/api/account/upgrade.post'
import adminListInvitesHandler from '../../server/api/admin/invite-codes/index.get'
import adminCreateInviteHandler from '../../server/api/admin/invite-codes/index.post'
import adminRevokeInviteHandler from '../../server/api/admin/invite-codes/[id].delete'
import * as controlSchema from '../../server/db/schema/control'
import { ensureControlDbBootstrapped, getControlDb } from '../../server/db/turso'
import {
  claimInviteCode,
  createInviteCode,
  finalizeInviteCodeRedemption,
  listInviteCodes,
  releaseInviteCode,
  revokeInviteCode,
  verifyInviteCode,
} from '../../server/repositories/invite-codes'
import * as membershipsRepo from '../../server/repositories/memberships'
import * as provisionService from '../../server/services/provision'
import { apiError } from '../../server/utils/errors'
import { resetRateLimits } from '../../server/utils/rate-limit'

const TEST_CONTROL_DB = 'local-control-invite-test.db'

function cleanupDbFiles() {
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${TEST_CONTROL_DB}${suffix}`
    if (existsSync(target)) {
      try {
        rmSync(target, { force: true })
      }
      catch {
        // Ignore delayed file lock cleanup on Windows
      }
    }
  }
}

function makeAuthedEvent(opts: {
  userId: string
  email: string
  emailVerified?: boolean
  body?: Record<string, unknown>
  ip?: string
}): H3Event {
  return {
    node: {
      req: {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': opts.ip ?? '203.0.113.10',
        },
        socket: { remoteAddress: opts.ip ?? '203.0.113.10' },
      },
      res: { setHeader: vi.fn(), getHeader: vi.fn() },
    },
    method: 'POST',
    headers: new Headers({
      'content-type': 'application/json',
      'x-forwarded-for': opts.ip ?? '203.0.113.10',
    }),
    context: {
      tamagoAuth: Promise.resolve({
        userId: opts.userId,
        email: opts.email,
        emailVerified: opts.emailVerified ?? true,
      }),
      _body: opts.body,
    },
    _body: opts.body,
  } as unknown as H3Event
}

function makeAdminEvent(opts: {
  method?: string
  email?: string
  body?: Record<string, unknown>
  params?: Record<string, string>
  query?: Record<string, string>
}): H3Event {
  const email = opts.email ?? 'admin@tamago.farm'
  return {
    node: {
      req: {
        method: opts.method ?? 'GET',
        headers: { 'content-type': 'application/json' },
      },
      res: { setHeader: vi.fn(), getHeader: vi.fn() },
    },
    method: opts.method ?? 'GET',
    headers: new Headers({ 'content-type': 'application/json' }),
    context: {
      params: opts.params ?? {},
      tamagoAuth: Promise.resolve({ userId: 'admin-1', email, emailVerified: true }),
      tamagoAdmin: Promise.resolve({ userId: 'admin-1', email, emailVerified: true }),
    },
    _body: opts.body,
    _query: opts.query,
  } as unknown as H3Event
}

vi.mock('h3', async () => {
  const actual = await vi.importActual<typeof import('h3')>('h3')
  return {
    ...actual,
    readBody: vi.fn(async (event: any) => event?._body ?? {}),
    getRouterParam: vi.fn((event: any, key: string) => event?.context?.params?.[key]),
    getQuery: vi.fn((event: any) => event?._query ?? {}),
  }
})

describe('Invite Codes Repository, Account Upgrade & Admin API', () => {
  const origEnv = { ...process.env }

  beforeAll(async () => {
    cleanupDbFiles()
    process.env.NUXT_TURSO_CONTROL_URL = `file:${TEST_CONTROL_DB}`
    await ensureControlDbBootstrapped()
  })

  beforeEach(async () => {
    resetRateLimits()
    process.env.NUXT_TURSO_CONTROL_URL = `file:${TEST_CONTROL_DB}`
    const db = getControlDb()
    await db.delete(controlSchema.inviteCodes)
    await db.delete(controlSchema.adminAuditLogs)
    await db.delete(controlSchema.memberships)
    await db.delete(controlSchema.tenants)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  afterAll(() => {
    process.env = origEnv
    cleanupDbFiles()
  })

  it('creates, lists, verifies without consuming, and revokes invite codes with audit logs', async () => {
    const created = await createInviteCode({
      email: 'Farmer@Example.COM ',
      note: 'Beta Cohort #1',
      expiresInDays: 7,
      createdByEmail: 'admin@tamago.farm',
    })

    expect(created.code).toMatch(/^TMG-[A-Z2-9]{4}-[A-Z2-9]{4}$/)
    expect(created.email).toBe('farmer@example.com')
    expect(created.note).toBe('Beta Cohort #1')
    expect(created.status).toBe('active')
    expect(created.expiresAt).toBeTruthy()

    const { inviteCodes: listed, total } = await listInviteCodes()
    expect(total).toBe(1)
    expect(listed).toHaveLength(1)
    expect(listed[0]!.id).toBe(created.id)

    // Case-insensitive code & email match without consuming
    const verified = await verifyInviteCode(` ${created.code.toLowerCase()} `, 'farmer@example.com')
    expect(verified).toEqual({ valid: true, expiresAt: created.expiresAt })

    const { inviteCodes: stillActive } = await listInviteCodes()
    expect(stillActive[0]!.status).toBe('active')

    // Wrong email is rejected
    await expect(verifyInviteCode(created.code, 'other@example.com')).rejects.toMatchObject({
      statusCode: 403,
      data: { code: 'forbidden' },
    })

    // Revoke marks revoked and blocks verification
    await expect(revokeInviteCode(created.id, 'admin@tamago.farm')).resolves.toEqual({ success: true })
    await expect(verifyInviteCode(created.code, 'farmer@example.com')).rejects.toMatchObject({
      statusCode: 403,
      data: { code: 'forbidden' },
    })

    const db = getControlDb()
    const logs = await db.select().from(controlSchema.adminAuditLogs)
    expect(logs.map(l => l.actionType)).toEqual(['invite_code_create', 'invite_code_revoke'])
  })

  it('rejects expired invite codes', async () => {
    const created = await createInviteCode({ createdByEmail: 'admin@tamago.farm' })
    const db = getControlDb()
    await db
      .update(controlSchema.inviteCodes)
      .set({ expiresAt: new Date(Date.now() - 60_000).toISOString() })
      .where(eq(controlSchema.inviteCodes.id, created.id))

    await expect(verifyInviteCode(created.code, 'anyone@example.com')).rejects.toMatchObject({
      statusCode: 403,
      data: { code: 'forbidden' },
    })
  })

  it('atomically allows only one concurrent claim per invite code and releases cleanly on failure', async () => {
    const created = await createInviteCode({ createdByEmail: 'admin@tamago.farm' })

    const results = await Promise.allSettled([
      claimInviteCode(created.code, 'u1@farm.com', 'uid-1'),
      claimInviteCode(created.code, 'u2@farm.com', 'uid-2'),
    ])

    const fulfilled = results.filter(r => r.status === 'fulfilled')
    const rejected = results.filter(r => r.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)

    const claimedId = (fulfilled[0] as PromiseFulfilledResult<{ inviteId: string }>).value.inviteId
    await releaseInviteCode(claimedId)

    // After release, it can be verified and claimed again
    await expect(verifyInviteCode(created.code, 'u2@farm.com')).resolves.toMatchObject({ valid: true })
  })

  it('POST /api/account/verify-invite checks validity, handles alreadyProvisioned, and rate limits', async () => {
    const created = await createInviteCode({ createdByEmail: 'admin@tamago.farm' })

    const validRes = await verifyInviteHandler(makeAuthedEvent({
      userId: 'user-v1',
      email: 'v1@farm.com',
      body: { inviteCode: created.code },
    }))
    expect(validRes).toEqual({ valid: true, expiresAt: created.expiresAt })

    vi.spyOn(membershipsRepo, 'findMembershipWithFarm').mockResolvedValueOnce({
      tenantId: 't-existing',
      farm: {
        id: 't-existing',
        name: 'Existing Farm',
        eggsPerTray: 30,
        currency: 'PHP',
        deviceId: 'D1',
        onboardingCompleted: true,
        sizes: [],
      },
    })

    const alreadyRes = await verifyInviteHandler(makeAuthedEvent({
      userId: 'user-v2',
      email: 'v2@farm.com',
      body: { inviteCode: 'ANY-CODE' },
    }))
    expect(alreadyRes).toEqual({ valid: true, alreadyProvisioned: true })

    // Rate limit test on user-rl (10 allowed, 11th throws 429)
    for (let i = 0; i < 10; i++) {
      await expect(verifyInviteHandler(makeAuthedEvent({
        userId: 'user-rl',
        email: 'rl@farm.com',
        body: { inviteCode: 'BAD-CODE' },
      }))).rejects.toMatchObject({ statusCode: 403 })
    }

    await expect(verifyInviteHandler(makeAuthedEvent({
      userId: 'user-rl',
      email: 'rl@farm.com',
      body: { inviteCode: 'BAD-CODE' },
    }))).rejects.toMatchObject({
      statusCode: 429,
      data: { code: 'rate_limited' },
    })
  })

  it('POST /api/account/upgrade enforces emailVerified, invite code, releases code on failure, and links tenant on success', async () => {
    const invite = await createInviteCode({ createdByEmail: 'admin@tamago.farm' })

    // Unverified email rejected before consuming invite
    await expect(upgradeHandler(makeAuthedEvent({
      userId: 'user-unverified',
      email: 'unv@farm.com',
      emailVerified: false,
      body: { farmName: 'Sunny Farm', inviteCode: invite.code },
    }))).rejects.toMatchObject({
      statusCode: 403,
      data: { code: 'forbidden' },
    })

    // Missing invite code rejected
    await expect(upgradeHandler(makeAuthedEvent({
      userId: 'user-nocode',
      email: 'nocode@farm.com',
      emailVerified: true,
      body: { farmName: 'Sunny Farm' },
    }))).rejects.toMatchObject({
      statusCode: 403,
      data: { code: 'forbidden' },
    })

    // Provision failure releases claimed invite code back to active
    const failSpy = vi.spyOn(provisionService, 'provisionTenantFarm').mockRejectedValueOnce(
      apiError(503, 'internal', 'Turso unavailable'),
    )
    await expect(upgradeHandler(makeAuthedEvent({
      userId: 'user-fail-once',
      email: 'owner@farm.com',
      emailVerified: true,
      body: { farmName: 'Sunny Farm', inviteCode: invite.code },
    }))).rejects.toMatchObject({ statusCode: 503 })
    expect(failSpy).toHaveBeenCalledOnce()

    const { inviteCodes: afterFail } = await listInviteCodes()
    expect(afterFail[0]!.status).toBe('active')
    expect(afterFail[0]!.redeemedByTenantId).toBeNull()

    // Successful upgrade provisions farm and marks invite redeemed with tenant link
    vi.restoreAllMocks()
    const db = getControlDb()
    const now = new Date().toISOString()
    vi.spyOn(provisionService, 'provisionTenantFarm').mockImplementationOnce(async (p) => {
      await db.insert(controlSchema.tenants).values({
        id: 'tenant-123',
        name: p.farmName,
        currency: p.currency ?? 'PHP',
        eggsPerTray: p.eggsPerTray ?? 30,
        dbUrl: 'file:local-tenant-123.db',
        dbAuthToken: '',
        tier: 'premium',
        createdAt: now,
        updatedAt: now,
      })
      await db.insert(controlSchema.memberships).values({
        id: 'mem-123',
        tenantId: 'tenant-123',
        userId: p.ownerUid,
        createdAt: now,
        updatedAt: now,
      })
      return { tenantId: 'tenant-123', dbUrl: 'file:local-tenant-123.db' }
    })

    vi.spyOn(membershipsRepo, 'findMembershipWithFarm')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        tenantId: 'tenant-123',
        farm: {
          id: 'tenant-123',
          name: 'Sunny Farm',
          eggsPerTray: 30,
          currency: 'PHP',
          deviceId: 'CLOUD',
          onboardingCompleted: true,
          sizes: [],
        },
      })

    const upgradeRes = await upgradeHandler(makeAuthedEvent({
      userId: 'owner-uid-1',
      email: 'owner@farm.com',
      emailVerified: true,
      body: { farmName: 'Sunny Farm', inviteCode: invite.code },
    }))
    expect(upgradeRes).toEqual({
      farm: {
        id: 'tenant-123',
        name: 'Sunny Farm',
        eggsPerTray: 30,
        currency: 'PHP',
        deviceId: 'CLOUD',
        onboardingCompleted: true,
        sizes: [],
      },
    })

    const { inviteCodes: afterSuccess } = await listInviteCodes()
    expect(afterSuccess[0]!.status).toBe('redeemed')
    expect(afterSuccess[0]!.redeemedByTenantId).toBe('tenant-123')
    expect(afterSuccess[0]!.redeemedByTenantName).toBe('Sunny Farm')

    // Revoking a redeemed code returns 409 conflict
    await expect(revokeInviteCode(invite.id, 'admin@tamago.farm')).rejects.toMatchObject({
      statusCode: 409,
      data: { code: 'conflict' },
    })

    // finalizeInviteCodeRedemption throws cleanly if membership missing
    await expect(finalizeInviteCodeRedemption(invite.id, 'non-existent-uid')).rejects.toMatchObject({
      statusCode: 500,
    })
  })

  it('POST /api/account/upgrade rate limits repeated calls', async () => {
    for (let i = 0; i < 5; i++) {
      await expect(upgradeHandler(makeAuthedEvent({
        userId: 'rl-upgrade-user',
        email: 'rl@farm.com',
        emailVerified: true,
        body: { farmName: 'Farm' },
      }))).rejects.toMatchObject({ statusCode: 403 })
    }

    await expect(upgradeHandler(makeAuthedEvent({
      userId: 'rl-upgrade-user',
      email: 'rl@farm.com',
      emailVerified: true,
      body: { farmName: 'Farm' },
    }))).rejects.toMatchObject({
      statusCode: 429,
      data: { code: 'rate_limited' },
    })
  })

  it('admin invite-codes routes list, create, validate UUID, and revoke codes', async () => {
    const createRes = await adminCreateInviteHandler(makeAdminEvent({
      method: 'POST',
      body: { email: 'newfarm@example.com', note: 'Admin generated', expiresInDays: 30 },
    }))
    expect(createRes.inviteCode.code).toMatch(/^TMG-/)
    expect(createRes.inviteCode.email).toBe('newfarm@example.com')

    const listRes = await adminListInvitesHandler(makeAdminEvent({ method: 'GET' }))
    expect(listRes.inviteCodes).toHaveLength(1)
    expect(listRes.total).toBe(1)
    expect(listRes.page).toBe(1)
    expect(listRes.limit).toBe(10)
    expect(listRes.inviteCodes[0]!.id).toBe(createRes.inviteCode.id)

    await expect(adminRevokeInviteHandler(makeAdminEvent({
      method: 'DELETE',
      params: { id: 'not-a-uuid' },
    }))).rejects.toMatchObject({
      statusCode: 400,
      data: { code: 'validation_failed' },
    })

    const revokeRes = await adminRevokeInviteHandler(makeAdminEvent({
      method: 'DELETE',
      params: { id: createRes.inviteCode.id },
    }))
    expect(revokeRes).toEqual({ success: true })
  })

  it('paginates invite codes by status with deterministic ordering and Zod query validation', async () => {
    const db = getControlDb()
    const baseTs = '2026-06-01T00:00:00.000Z'
    const rows = [
      { id: 'inv-b', code: 'TMG-BBBB-0001', status: 'active' as const, createdAt: baseTs },
      { id: 'inv-a', code: 'TMG-AAAA-0001', status: 'active' as const, createdAt: baseTs },
      { id: 'inv-c', code: 'TMG-CCCC-0001', status: 'active' as const, createdAt: '2026-06-02T00:00:00.000Z' },
      { id: 'inv-d', code: 'TMG-DDDD-0001', status: 'revoked' as const, createdAt: '2026-06-03T00:00:00.000Z' },
      { id: 'inv-e', code: 'TMG-EEEE-0001', status: 'redeemed' as const, createdAt: '2026-06-04T00:00:00.000Z' },
    ]
    for (const r of rows) {
      await db.insert(controlSchema.inviteCodes).values({
        id: r.id,
        code: r.code,
        email: null,
        note: null,
        status: r.status,
        redeemedByTenantId: null,
        redeemedByUserId: null,
        redeemedAt: null,
        expiresAt: null,
        createdByEmail: 'admin@tamago.farm',
        createdAt: r.createdAt,
        updatedAt: r.createdAt,
      })
    }

    // All statuses: page 1 limit 2 -> inv-e, inv-d
    const page1 = await listInviteCodes({ page: 1, limit: 2, status: 'all' })
    expect(page1.total).toBe(5)
    expect(page1.page).toBe(1)
    expect(page1.limit).toBe(2)
    expect(page1.inviteCodes.map(c => c.id)).toEqual(['inv-e', 'inv-d'])

    // Active only: createdAt DESC, id ASC tie-breaker (inv-c, then inv-a before inv-b)
    const activePage1 = await adminListInvitesHandler(makeAdminEvent({
      method: 'GET',
      query: { page: '1', limit: '2', status: 'active' },
    }))
    expect(activePage1.total).toBe(3)
    expect(activePage1.inviteCodes.map(c => c.id)).toEqual(['inv-c', 'inv-a'])

    const activePage2 = await adminListInvitesHandler(makeAdminEvent({
      method: 'GET',
      query: { page: '2', limit: '2', status: 'active' },
    }))
    expect(activePage2.total).toBe(3)
    expect(activePage2.inviteCodes.map(c => c.id)).toEqual(['inv-b'])

    // Invalid status or limit > 100 throws 400 validation_failed
    await expect(adminListInvitesHandler(makeAdminEvent({
      method: 'GET',
      query: { status: 'bogus' },
    }))).rejects.toMatchObject({ statusCode: 400, data: { code: 'validation_failed' } })

    await expect(adminListInvitesHandler(makeAdminEvent({
      method: 'GET',
      query: { limit: '101' },
    }))).rejects.toMatchObject({ statusCode: 400, data: { code: 'validation_failed' } })
  })
})
