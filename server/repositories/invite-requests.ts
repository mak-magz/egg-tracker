import { randomUUID } from 'node:crypto'
import { and, asc, count, desc, eq, like, or } from 'drizzle-orm'
import type {
  AdminDismissInviteRequestResponse,
  AdminInviteRequestItem,
  AdminInviteRequestsResponse,
  AdminIssueInviteRequestResponse,
  InviteRequestStatus,
  PublicInviteRequestResponse,
} from '../../shared/types/api'
import { ensureControlDbBootstrapped, getControlDb } from '../db/turso'
import * as controlSchema from '../db/schema/control'
import { apiError } from '../utils/errors'
import { recordAdminAuditLog } from './admin-audit'
import { createInviteCode } from './invite-codes'

async function controlDb() {
  await ensureControlDbBootstrapped()
  return getControlDb()
}

function toAdminInviteRequestItem(
  row: controlSchema.ControlInviteRequestRow,
  invite?: controlSchema.ControlInviteCodeRow | null,
): AdminInviteRequestItem {
  return {
    id: row.id,
    email: row.email,
    farmName: row.farmName ?? null,
    status: row.status as InviteRequestStatus,
    createdAt: row.createdAt,
    reviewedAt: row.reviewedAt ?? null,
    reviewedByEmail: row.reviewedByEmail ?? null,
    inviteCodeId: row.inviteCodeId ?? null,
    inviteCode: invite?.code ?? null,
    inviteExpiresAt: invite?.expiresAt ?? null,
    inviteStatus: (invite?.status as AdminInviteRequestItem['inviteStatus']) ?? null,
  }
}

export async function submitPublicInviteRequest(input: {
  email: string
  farmName?: string
}): Promise<PublicInviteRequestResponse> {
  const db = await controlDb()
  const email = input.email.trim().toLowerCase()
  const farmName = input.farmName?.trim() ? input.farmName.trim().slice(0, 120) : null

  const existingPending = await db
    .select({ id: controlSchema.inviteRequests.id })
    .from(controlSchema.inviteRequests)
    .where(and(
      eq(controlSchema.inviteRequests.email, email),
      eq(controlSchema.inviteRequests.status, 'pending'),
    ))
    .limit(1)

  if (existingPending[0]) {
    return { ok: true }
  }

  const now = new Date().toISOString()
  try {
    await db.insert(controlSchema.inviteRequests).values({
      id: randomUUID(),
      email,
      farmName,
      status: 'pending',
      inviteCodeId: null,
      reviewedByEmail: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    })
  }
  catch (err) {
    const msg = (err as { message?: string })?.message ?? ''
    const code = (err as { code?: string })?.code ?? ''
    if (/unique/i.test(msg) || /SQLITE_CONSTRAINT/i.test(code)) {
      return { ok: true }
    }
    throw err
  }

  return { ok: true }
}

export async function countPendingInviteRequests(): Promise<number> {
  const db = await controlDb()
  const [row] = await db
    .select({ total: count() })
    .from(controlSchema.inviteRequests)
    .where(eq(controlSchema.inviteRequests.status, 'pending'))

  return Number(row?.total ?? 0)
}

export async function listInviteRequests(options?: {
  status?: 'all' | 'pending' | 'issued' | 'dismissed'
  search?: string
  page?: number
  limit?: number
}): Promise<AdminInviteRequestsResponse> {
  const db = await controlDb()
  const page = Math.max(1, Math.floor(options?.page || 1))
  const limit = Math.min(100, Math.max(1, Math.floor(options?.limit || 20)))
  const offset = (page - 1) * limit

  const conditions = []
  if (options?.status && options.status !== 'all') {
    conditions.push(eq(controlSchema.inviteRequests.status, options.status))
  }

  const search = options?.search?.trim()
  if (search) {
    const pattern = `%${search}%`
    conditions.push(
      or(
        like(controlSchema.inviteRequests.email, pattern),
        like(controlSchema.inviteRequests.farmName, pattern),
      ),
    )
  }

  const wherePredicate = conditions.length > 0 ? and(...conditions) : undefined

  const rowsQuery = db
    .select({
      request: controlSchema.inviteRequests,
      invite: controlSchema.inviteCodes,
    })
    .from(controlSchema.inviteRequests)
    .leftJoin(
      controlSchema.inviteCodes,
      eq(controlSchema.inviteRequests.inviteCodeId, controlSchema.inviteCodes.id),
    )

  const rows = await (wherePredicate ? rowsQuery.where(wherePredicate) : rowsQuery)
    .orderBy(desc(controlSchema.inviteRequests.createdAt), asc(controlSchema.inviteRequests.id))
    .limit(limit)
    .offset(offset)

  const countQuery = db.select({ total: count() }).from(controlSchema.inviteRequests)
  const [countRow] = await (wherePredicate ? countQuery.where(wherePredicate) : countQuery)
  const total = Number(countRow?.total ?? 0)
  const pendingCount = await countPendingInviteRequests()

  return {
    items: rows.map(r => toAdminInviteRequestItem(r.request, r.invite)),
    total,
    page,
    limit,
    pendingCount,
  }
}

export async function issueInviteForRequest(
  id: string,
  options: {
    operatorEmail: string
    expiresInDays?: number
    note?: string
  },
): Promise<AdminIssueInviteRequestResponse> {
  const db = await controlDb()
  const [existing] = await db
    .select()
    .from(controlSchema.inviteRequests)
    .where(eq(controlSchema.inviteRequests.id, id))
    .limit(1)

  if (!existing) {
    throw apiError(404, 'not_found', 'Invite request not found')
  }

  if (existing.status !== 'pending') {
    throw apiError(409, 'conflict', 'Invite request has already been processed')
  }

  const expiresInDays = options.expiresInDays ?? 14
  const inviteCode = await createInviteCode({
    email: existing.email,
    note: options.note ?? existing.farmName ?? undefined,
    expiresInDays,
    createdByEmail: options.operatorEmail,
    skipAuditLog: true,
  })

  const now = new Date().toISOString()
  const updatedRows = await db
    .update(controlSchema.inviteRequests)
    .set({
      status: 'issued',
      inviteCodeId: inviteCode.id,
      reviewedByEmail: options.operatorEmail,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(and(
      eq(controlSchema.inviteRequests.id, id),
      eq(controlSchema.inviteRequests.status, 'pending'),
    ))
    .returning()

  const updated = updatedRows[0]
  if (!updated) {
    await db
      .delete(controlSchema.inviteCodes)
      .where(and(
        eq(controlSchema.inviteCodes.id, inviteCode.id),
        eq(controlSchema.inviteCodes.status, 'active'),
      ))
    throw apiError(409, 'conflict', 'Invite request has already been processed')
  }

  await recordAdminAuditLog({
    operatorEmail: options.operatorEmail,
    actionType: 'invite_request_issue',
    targetId: existing.id,
    summary: `Issued invite code for request ${existing.id}`,
    details: {
      inviteCodeId: inviteCode.id,
      expiresInDays,
    },
  })

  return {
    request: {
      id: updated.id,
      email: updated.email,
      farmName: updated.farmName ?? null,
      status: updated.status as InviteRequestStatus,
      createdAt: updated.createdAt,
      reviewedAt: updated.reviewedAt ?? null,
      reviewedByEmail: updated.reviewedByEmail ?? null,
      inviteCodeId: inviteCode.id,
      inviteCode: inviteCode.code,
      inviteExpiresAt: inviteCode.expiresAt,
      inviteStatus: inviteCode.status,
    },
    inviteCode,
  }
}

export async function dismissInviteRequest(
  id: string,
  operatorEmail: string,
): Promise<AdminDismissInviteRequestResponse> {
  const db = await controlDb()
  const [existing] = await db
    .select()
    .from(controlSchema.inviteRequests)
    .where(eq(controlSchema.inviteRequests.id, id))
    .limit(1)

  if (!existing) {
    throw apiError(404, 'not_found', 'Invite request not found')
  }

  if (existing.status !== 'pending') {
    throw apiError(409, 'conflict', 'Invite request has already been processed')
  }

  const now = new Date().toISOString()
  const updatedRows = await db
    .update(controlSchema.inviteRequests)
    .set({
      status: 'dismissed',
      reviewedByEmail: operatorEmail,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(and(
      eq(controlSchema.inviteRequests.id, id),
      eq(controlSchema.inviteRequests.status, 'pending'),
    ))
    .returning()

  const updated = updatedRows[0]
  if (!updated) {
    throw apiError(409, 'conflict', 'Invite request has already been processed')
  }

  await recordAdminAuditLog({
    operatorEmail,
    actionType: 'invite_request_dismiss',
    targetId: existing.id,
    summary: `Dismissed invite request ${existing.id}`,
  })

  return {
    request: toAdminInviteRequestItem(updated, null),
  }
}
