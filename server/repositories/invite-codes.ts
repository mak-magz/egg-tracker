import { randomInt, randomUUID } from 'node:crypto'
import { and, asc, count, desc, eq, gt, isNull, or } from 'drizzle-orm'
import type { AdminInviteCodeItem } from '../../shared/types/api'
import { ensureControlDbBootstrapped, getControlDb } from '../db/turso'
import * as controlSchema from '../db/schema/control'
import { apiError } from '../utils/errors'
import { recordAdminAuditLog } from './admin-audit'
import { findMembershipWithFarm } from './memberships'

// Unambiguous uppercase alphanumeric characters (excludes 0/O, 1/I)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const DEFAULT_EXPIRY_DAYS = 14
const INVALID_INVITE_MESSAGE = 'Invalid, expired, or already used invite code.'

function generateCodeString(): string {
  const segment = () => {
    let out = ''
    for (let i = 0; i < 4; i++) {
      out += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)]
    }
    return out
  }
  return `TMG-${segment()}-${segment()}`
}

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase()
}

function isExpired(expiresAt: string | null, nowMs = Date.now()): boolean {
  if (!expiresAt) return false
  const parsed = Date.parse(expiresAt)
  if (!Number.isFinite(parsed)) return true
  return parsed <= nowMs
}

function emailMatchesInvite(inviteEmail: string | null, userEmail: string): boolean {
  if (!inviteEmail) return true
  const normalizedInvite = inviteEmail.trim().toLowerCase()
  const normalizedUser = userEmail.trim().toLowerCase()
  return Boolean(normalizedUser) && normalizedInvite === normalizedUser
}

function toAdminInviteCodeItem(
  row: controlSchema.ControlInviteCodeRow,
  tenantName: string | null,
): AdminInviteCodeItem {
  return {
    id: row.id,
    code: row.code,
    email: row.email,
    note: row.note,
    status: row.status,
    redeemedByTenantId: row.redeemedByTenantId,
    redeemedByTenantName: tenantName,
    redeemedAt: row.redeemedAt,
    expiresAt: row.expiresAt,
    createdByEmail: row.createdByEmail,
    createdAt: row.createdAt,
  }
}

export interface CreateInviteCodeInput {
  email?: string
  note?: string
  expiresInDays?: number
  createdByEmail: string
  skipAuditLog?: boolean
}

async function controlDb() {
  await ensureControlDbBootstrapped()
  return getControlDb()
}

export async function createInviteCode(input: CreateInviteCodeInput): Promise<AdminInviteCodeItem> {
  const db = await controlDb()
  const nowDate = new Date()
  const now = nowDate.toISOString()

  const normalizedEmail = input.email?.trim() ? input.email.trim().toLowerCase() : null
  const normalizedNote = input.note?.trim() ? input.note.trim().slice(0, 500) : null
  const days = input.expiresInDays ?? DEFAULT_EXPIRY_DAYS
  const expiresAt = new Date(nowDate.getTime() + days * 86_400_000).toISOString()

  const id = randomUUID()
  let inserted: controlSchema.ControlInviteCodeRow | null = null

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateCodeString()
    try {
      const rows = await db
        .insert(controlSchema.inviteCodes)
        .values({
          id,
          code,
          email: normalizedEmail,
          note: normalizedNote,
          status: 'active',
          redeemedByTenantId: null,
          redeemedByUserId: null,
          redeemedAt: null,
          expiresAt,
          createdByEmail: input.createdByEmail,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
      if (rows[0]) {
        inserted = rows[0]
        break
      }
    }
    catch (err) {
      const msg = (err as { message?: string })?.message ?? ''
      if (!/unique/i.test(msg) || attempt === 4) {
        throw err
      }
    }
  }

  if (!inserted) {
    throw apiError(500, 'internal', 'Failed to generate unique invite code')
  }

  if (!input.skipAuditLog) {
    await recordAdminAuditLog({
      operatorEmail: input.createdByEmail,
      actionType: 'invite_code_create',
      targetId: inserted.id,
      summary: `Created invite code ${inserted.id}`,
      details: {
        hasEmailRestriction: Boolean(normalizedEmail),
        expiresInDays: days,
      },
    })
  }

  return toAdminInviteCodeItem(inserted, null)
}

export async function listInviteCodes(options?: {
  page?: number
  limit?: number
  status?: 'all' | 'active' | 'redeemed' | 'revoked'
}): Promise<{ inviteCodes: AdminInviteCodeItem[], total: number, page: number, limit: number }> {
  const db = await controlDb()
  const page = Math.max(1, Math.floor(options?.page || 1))
  const limit = Math.min(100, Math.max(1, Math.floor(options?.limit || 10)))
  const offset = (page - 1) * limit
  const status = options?.status && options.status !== 'all' ? options.status : undefined
  const wherePredicate = status ? eq(controlSchema.inviteCodes.status, status) : undefined

  const rowsQuery = db
    .select({
      invite: controlSchema.inviteCodes,
      tenantName: controlSchema.tenants.name,
    })
    .from(controlSchema.inviteCodes)
    .leftJoin(controlSchema.tenants, eq(controlSchema.inviteCodes.redeemedByTenantId, controlSchema.tenants.id))

  const rows = await (wherePredicate ? rowsQuery.where(wherePredicate) : rowsQuery)
    .orderBy(desc(controlSchema.inviteCodes.createdAt), asc(controlSchema.inviteCodes.id))
    .limit(limit)
    .offset(offset)

  const countQuery = db
    .select({ total: count() })
    .from(controlSchema.inviteCodes)
  const [countRow] = await (wherePredicate ? countQuery.where(wherePredicate) : countQuery)
  const total = Number(countRow?.total ?? 0)

  return {
    inviteCodes: rows.map(r => toAdminInviteCodeItem(r.invite, r.tenantName ?? null)),
    total,
    page,
    limit,
  }
}

export async function revokeInviteCode(id: string, operatorEmail: string): Promise<{ success: true }> {
  const db = await controlDb()
  const existingRows = await db
    .select()
    .from(controlSchema.inviteCodes)
    .where(eq(controlSchema.inviteCodes.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    throw apiError(404, 'not_found', 'Invite code not found')
  }

  if (existing.status === 'redeemed') {
    throw apiError(409, 'conflict', 'Cannot revoke an already redeemed invite code')
  }

  if (existing.status === 'active') {
    const now = new Date().toISOString()
    await db
      .update(controlSchema.inviteCodes)
      .set({ status: 'revoked', updatedAt: now })
      .where(and(
        eq(controlSchema.inviteCodes.id, id),
        eq(controlSchema.inviteCodes.status, 'active'),
      ))

    await recordAdminAuditLog({
      operatorEmail,
      actionType: 'invite_code_revoke',
      targetId: id,
      summary: `Revoked invite code ${id}`,
    })
  }

  return { success: true }
}

export async function verifyInviteCode(rawCode: string, userEmail: string): Promise<{ valid: true, expiresAt: string | null }> {
  const code = normalizeInviteCode(rawCode)
  if (!code) {
    throw apiError(403, 'forbidden', INVALID_INVITE_MESSAGE)
  }

  const db = await controlDb()
  const rows = await db
    .select()
    .from(controlSchema.inviteCodes)
    .where(eq(controlSchema.inviteCodes.code, code))
    .limit(1)

  const row = rows[0]
  if (
    !row
    || row.status !== 'active'
    || isExpired(row.expiresAt)
    || !emailMatchesInvite(row.email, userEmail)
  ) {
    throw apiError(403, 'forbidden', INVALID_INVITE_MESSAGE)
  }

  return {
    valid: true,
    expiresAt: row.expiresAt ?? null,
  }
}

export async function claimInviteCode(rawCode: string, userEmail: string, userId: string): Promise<{ inviteId: string, code: string }> {
  const code = normalizeInviteCode(rawCode)
  if (!code) {
    throw apiError(403, 'forbidden', INVALID_INVITE_MESSAGE)
  }

  const db = await controlDb()
  const rows = await db
    .select()
    .from(controlSchema.inviteCodes)
    .where(eq(controlSchema.inviteCodes.code, code))
    .limit(1)

  const row = rows[0]
  const now = new Date().toISOString()
  if (
    !row
    || row.status !== 'active'
    || isExpired(row.expiresAt)
    || !emailMatchesInvite(row.email, userEmail)
  ) {
    throw apiError(403, 'forbidden', INVALID_INVITE_MESSAGE)
  }

  const claimed = await db
    .update(controlSchema.inviteCodes)
    .set({
      status: 'redeemed',
      redeemedByUserId: userId,
      redeemedAt: now,
      updatedAt: now,
    })
    .where(and(
      eq(controlSchema.inviteCodes.id, row.id),
      eq(controlSchema.inviteCodes.status, 'active'),
      or(
        isNull(controlSchema.inviteCodes.expiresAt),
        gt(controlSchema.inviteCodes.expiresAt, now),
      ),
    ))
    .returning({ id: controlSchema.inviteCodes.id })

  if (claimed.length === 0) {
    throw apiError(403, 'forbidden', INVALID_INVITE_MESSAGE)
  }

  return { inviteId: row.id, code: row.code }
}

export async function releaseInviteCode(inviteId: string): Promise<void> {
  const db = await controlDb()
  const now = new Date().toISOString()
  await db
    .update(controlSchema.inviteCodes)
    .set({
      status: 'active',
      redeemedByUserId: null,
      redeemedByTenantId: null,
      redeemedAt: null,
      updatedAt: now,
    })
    .where(and(
      eq(controlSchema.inviteCodes.id, inviteId),
      eq(controlSchema.inviteCodes.status, 'redeemed'),
      isNull(controlSchema.inviteCodes.redeemedByTenantId),
    ))
}

export async function finalizeInviteCodeRedemption(inviteId: string, userId: string) {
  const membership = await findMembershipWithFarm(userId)
  if (!membership) {
    throw apiError(500, 'internal', 'Provisioned farm membership not found')
  }

  const db = await controlDb()
  const now = new Date().toISOString()
  await db
    .update(controlSchema.inviteCodes)
    .set({
      redeemedByTenantId: membership.tenantId,
      redeemedByUserId: userId,
      updatedAt: now,
    })
    .where(eq(controlSchema.inviteCodes.id, inviteId))

  return { farm: membership.farm }
}
