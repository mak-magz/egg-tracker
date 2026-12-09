/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, rmSync } from 'node:fs'
import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import publicSubmitHandler from '../../server/api/public/invite-requests.post'
import adminListHandler from '../../server/api/admin/invite-requests/index.get'
import adminIssueHandler from '../../server/api/admin/invite-requests/[id]/issue.post'
import adminDismissHandler from '../../server/api/admin/invite-requests/[id]/dismiss.post'
import * as controlSchema from '../../server/db/schema/control'
import { ensureControlDbBootstrapped, getControlDb } from '../../server/db/turso'
import { countPendingInviteRequests, issueInviteForRequest } from '../../server/repositories/invite-requests'
import { getAdminFleetMetrics } from '../../server/repositories/admin-tenants'
import * as tursoPlatform from '../../server/services/turso-platform'
import { resetRateLimits } from '../../server/utils/rate-limit'

const TEST_CONTROL_DB = 'local-control-invite-requests-test.db'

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

function makePublicEvent(opts: {
  body?: Record<string, unknown>
  ip?: string
  headers?: Record<string, string>
}): H3Event {
  const ip = opts.ip ?? '203.0.113.50'
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-forwarded-for': ip,
    ...opts.headers,
  }
  return {
    node: {
      req: {
        method: 'POST',
        headers,
        socket: { remoteAddress: ip },
      },
      res: { setHeader: vi.fn(), getHeader: vi.fn() },
    },
    method: 'POST',
    headers: new Headers(headers),
    context: {},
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

describe('Public Invite Requests & Admin Queue', () => {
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
    await db.delete(controlSchema.inviteRequests)
    await db.delete(controlSchema.inviteCodes)
    await db.delete(controlSchema.adminAuditLogs)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  afterAll(() => {
    process.env = origEnv
    cleanupDbFiles()
  })

  it('validates email and farmName on POST /api/public/invite-requests', async () => {
    await expect(
      publicSubmitHandler(makePublicEvent({ body: { email: '' } })),
    ).rejects.toMatchObject({
      statusCode: 400,
      data: { code: 'validation_failed' },
    })

    await expect(
      publicSubmitHandler(makePublicEvent({ body: { email: 'not-an-email' } })),
    ).rejects.toMatchObject({
      statusCode: 400,
      data: { code: 'validation_failed' },
    })

    await expect(
      publicSubmitHandler(makePublicEvent({
        body: { email: 'farmer@example.com', farmName: 'A'.repeat(121) },
      })),
    ).rejects.toMatchObject({
      statusCode: 400,
      data: { code: 'validation_failed' },
    })
  })

  it('silently accepts honeypot submissions without writing to the database', async () => {
    const res = await publicSubmitHandler(makePublicEvent({
      body: {
        email: 'bot@spam.example',
        farmName: 'Bot Farm',
        website: 'https://spam.example',
      },
    }))

    expect(res).toEqual({ ok: true })
    const db = getControlDb()
    const rows = await db.select().from(controlSchema.inviteRequests)
    expect(rows).toHaveLength(0)
  })

  it('handles duplicate pending email with non-leaking 200 and preserves original farmName', async () => {
    const first = await publicSubmitHandler(makePublicEvent({
      ip: '198.51.100.1',
      body: { email: '  Maria@SunriseFarm.PH ', farmName: 'Sunrise Poultry Farm' },
    }))
    expect(first).toEqual({ ok: true })

    const second = await publicSubmitHandler(makePublicEvent({
      ip: '198.51.100.2',
      body: { email: 'maria@sunrisefarm.ph', farmName: 'Overwritten Name' },
    }))
    expect(second).toEqual({ ok: true })

    const db = getControlDb()
    const rows = await db.select().from(controlSchema.inviteRequests)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.email).toBe('maria@sunrisefarm.ph')
    expect(rows[0]?.farmName).toBe('Sunrise Poultry Farm')
    expect(rows[0]?.status).toBe('pending')
  })

  it('enforces per-IP (5/15m) and per-IP+email (3/15m) rate limits with 429 rate_limited', async () => {
    // Per-IP+email: 3 allowed, 4th blocked
    for (let i = 0; i < 3; i++) {
      const res = await publicSubmitHandler(makePublicEvent({
        ip: '203.0.113.77',
        body: { email: 'repeat@example.com' },
      }))
      expect(res).toEqual({ ok: true })
    }

    await expect(
      publicSubmitHandler(makePublicEvent({
        ip: '203.0.113.77',
        body: { email: 'repeat@example.com' },
      })),
    ).rejects.toMatchObject({
      statusCode: 429,
      data: { code: 'rate_limited' },
    })

    // Per-IP: 5 allowed across distinct emails, 6th blocked
    for (let i = 0; i < 5; i++) {
      const res = await publicSubmitHandler(makePublicEvent({
        ip: '203.0.113.88',
        body: { email: `user${i}@example.com` },
      }))
      expect(res).toEqual({ ok: true })
    }

    await expect(
      publicSubmitHandler(makePublicEvent({
        ip: '203.0.113.88',
        body: { email: 'user5@example.com' },
      })),
    ).rejects.toMatchObject({
      statusCode: 429,
      data: { code: 'rate_limited' },
    })
  })

  it('lists, filters, searches, and counts pending invite requests in admin queue', async () => {
    await publicSubmitHandler(makePublicEvent({
      ip: '198.51.100.10',
      body: { email: 'maria@sunrisefarm.ph', farmName: 'Sunrise Poultry' },
    }))
    await publicSubmitHandler(makePublicEvent({
      ip: '198.51.100.11',
      body: { email: 'juan@batangaseggs.com', farmName: 'Batangas Layer Farm' },
    }))

    const listAll = await adminListHandler(makeAdminEvent({
      query: { status: 'pending', page: '1', limit: '20' },
    }))
    expect(listAll.total).toBe(2)
    expect(listAll.pendingCount).toBe(2)
    expect(listAll.items).toHaveLength(2)

    const searched = await adminListHandler(makeAdminEvent({
      query: { status: 'all', search: 'Batangas' },
    }))
    expect(searched.total).toBe(1)
    expect(searched.items[0]?.email).toBe('juan@batangaseggs.com')
    expect(searched.pendingCount).toBe(2)

    vi.spyOn(tursoPlatform, 'getTursoOrganizationMetrics').mockResolvedValue({
      configured: false,
      totalDatabases: 0,
      totalRowsRead: 0,
      totalRowsWritten: 0,
      totalStorageBytes: 0,
    } as any)
    const metrics = await getAdminFleetMetrics()
    expect(metrics.fleet.pendingInviteRequestsCount).toBe(2)
  })

  it('issues an invite code once, logs a single audit entry without PII, and rejects double-issue with 409', async () => {
    await publicSubmitHandler(makePublicEvent({
      ip: '198.51.100.20',
      body: { email: 'maria@sunrisefarm.ph', farmName: 'Sunrise Poultry' },
    }))

    const db = getControlDb()
    const [reqRow] = await db.select().from(controlSchema.inviteRequests)
    expect(reqRow).toBeDefined()

    const issued = await adminIssueHandler(makeAdminEvent({
      method: 'POST',
      params: { id: reqRow!.id },
      body: { expiresInDays: 21 },
    }))

    expect(issued.request.status).toBe('issued')
    expect(issued.request.inviteCodeId).toBe(issued.inviteCode.id)
    expect(issued.request.inviteCode).toMatch(/^TMG-/)
    expect(issued.inviteCode.email).toBe('maria@sunrisefarm.ph')
    expect(issued.inviteCode.note).toBe('Sunrise Poultry')

    // Single audit log entry (skipAuditLog: true on createInviteCode)
    const auditRows = await db.select().from(controlSchema.adminAuditLogs)
    expect(auditRows).toHaveLength(1)
    expect(auditRows[0]?.actionType).toBe('invite_request_issue')
    expect(auditRows[0]?.targetId).toBe(reqRow!.id)
    expect(auditRows[0]?.summary).not.toContain('maria@sunrisefarm.ph')

    // Second issue attempt returns 409 conflict
    await expect(
      adminIssueHandler(makeAdminEvent({
        method: 'POST',
        params: { id: reqRow!.id },
        body: {},
      })),
    ).rejects.toMatchObject({
      statusCode: 409,
      data: { code: 'conflict' },
    })

    // Dismissing an already-issued request returns 409 conflict
    await expect(
      adminDismissHandler(makeAdminEvent({
        method: 'POST',
        params: { id: reqRow!.id },
      })),
    ).rejects.toMatchObject({
      statusCode: 409,
      data: { code: 'conflict' },
    })

    expect(await countPendingInviteRequests()).toBe(0)
  })

  it('dismisses a pending request, records audit log, and allows a dismissed email to re-request later', async () => {
    await publicSubmitHandler(makePublicEvent({
      ip: '198.51.100.30',
      body: { email: 'retry@example.com', farmName: 'First Attempt' },
    }))

    const db = getControlDb()
    const [reqRow] = await db.select().from(controlSchema.inviteRequests)

    const dismissed = await adminDismissHandler(makeAdminEvent({
      method: 'POST',
      params: { id: reqRow!.id },
    }))
    expect(dismissed.request.status).toBe('dismissed')
    expect(dismissed.request.reviewedByEmail).toBe('admin@tamago.farm')

    const auditRows = await db
      .select()
      .from(controlSchema.adminAuditLogs)
      .where(eq(controlSchema.adminAuditLogs.actionType, 'invite_request_dismiss'))
    expect(auditRows).toHaveLength(1)
    expect(auditRows[0]?.targetId).toBe(reqRow!.id)

    // Re-submitting after dismissal creates a new pending row (partial unique index allows it)
    const resubmitted = await publicSubmitHandler(makePublicEvent({
      ip: '198.51.100.31',
      body: { email: 'retry@example.com', farmName: 'Second Attempt' },
    }))
    expect(resubmitted).toEqual({ ok: true })
    expect(await countPendingInviteRequests()).toBe(1)

    // Missing ID returns 404
    await expect(
      issueInviteForRequest('missing-id', { operatorEmail: 'admin@tamago.farm' }),
    ).rejects.toMatchObject({
      statusCode: 404,
      data: { code: 'not_found' },
    })
  })
})
