import { and, asc, count, desc, eq, inArray, like, or } from 'drizzle-orm'
import { ensureControlDbBootstrapped, getControlDb, getTenantDrizzleDb } from '../db/turso'
import * as controlSchema from '../db/schema/control'
import * as tenantSchema from '../db/schema/tenant'
import { getTursoOrganizationMetrics, testDatabasePing } from '../services/turso-platform'
import { recordAdminAuditLog } from './admin-audit'
import { countPendingInviteRequests } from './invite-requests'
import { apiError } from '../utils/errors'
import { getFirebaseAdminAuth } from '../utils/auth'

export async function listAdminTenants(options?: {
  page?: number
  limit?: number
  search?: string
  tier?: 'all' | 'free' | 'premium'
}) {
  await ensureControlDbBootstrapped()
  const controlDb = getControlDb()
  const page = Math.max(1, Math.floor(options?.page || 1))
  const limit = Math.min(100, Math.max(1, Math.floor(options?.limit || 20)))
  const offset = (page - 1) * limit

  const conditions = []
  if (options?.tier && options.tier !== 'all') {
    conditions.push(eq(controlSchema.tenants.tier, options.tier))
  }

  const search = options?.search?.trim()
  if (search) {
    const pattern = `%${search}%`
    conditions.push(
      or(
        like(controlSchema.tenants.name, pattern),
        like(controlSchema.tenants.id, pattern),
      ),
    )
  }

  const wherePredicate = conditions.length > 0 ? and(...conditions) : undefined

  const tenantsQuery = controlDb.select().from(controlSchema.tenants)
  const rawTenants = await (wherePredicate ? tenantsQuery.where(wherePredicate) : tenantsQuery)
    .orderBy(desc(controlSchema.tenants.createdAt), asc(controlSchema.tenants.id))
    .limit(limit)
    .offset(offset)

  const countQuery = controlDb.select({ total: count() }).from(controlSchema.tenants)
  const [countRow] = await (wherePredicate ? countQuery.where(wherePredicate) : countQuery)
  const total = Number(countRow?.total ?? 0)

  const tenantIds = rawTenants.map(t => t.id)
  const memberCountMap = new Map<string, number>()
  if (tenantIds.length > 0) {
    const rawMemberships = await controlDb
      .select({
        tenantId: controlSchema.memberships.tenantId,
        memberCount: count(),
      })
      .from(controlSchema.memberships)
      .where(inArray(controlSchema.memberships.tenantId, tenantIds))
      .groupBy(controlSchema.memberships.tenantId)

    for (const m of rawMemberships) {
      memberCountMap.set(m.tenantId, Number(m.memberCount ?? 0))
    }
  }

  const tenants = rawTenants.map(t => ({
    id: t.id,
    name: t.name,
    tier: t.tier as 'free' | 'premium',
    eggsPerTray: t.eggsPerTray,
    currency: t.currency,
    dbUrl: t.dbUrl,
    dbType: t.dbUrl.startsWith('file:') ? ('local' as const) : ('turso' as const),
    hasToken: Boolean(t.dbAuthToken),
    memberCount: memberCountMap.get(t.id) || 0,
    tursoStatus: 'ready',
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  }))

  return { tenants, total, page, limit }
}

export async function listAdminTenantOptions(): Promise<{ options: Array<{ id: string, name: string }> }> {
  await ensureControlDbBootstrapped()
  const controlDb = getControlDb()
  const rows = await controlDb
    .select({
      id: controlSchema.tenants.id,
      name: controlSchema.tenants.name,
    })
    .from(controlSchema.tenants)
    .orderBy(asc(controlSchema.tenants.name), asc(controlSchema.tenants.id))

  return { options: rows }
}

export async function getAdminTenantDetails(tenantId: string) {
  const controlDb = getControlDb()
  const [tenant] = await controlDb
    .select()
    .from(controlSchema.tenants)
    .where(eq(controlSchema.tenants.id, tenantId))

  if (!tenant) throw apiError(404, 'not_found')

  const memberships = await controlDb
    .select()
    .from(controlSchema.memberships)
    .where(eq(controlSchema.memberships.tenantId, tenantId))

  const adminAuth = getFirebaseAdminAuth()
  const members = await Promise.all(
    memberships.map(async (m) => {
      let email = ''
      try {
        const u = await adminAuth.getUser(m.userId)
        email = u.email || ''
      }
      catch {
        // Fallback if user lookup fails
      }
      return {
        userId: m.userId,
        email,
        role: 'owner',
        createdAt: m.createdAt,
      }
    }),
  )

  return {
    tenant: {
      id: tenant.id,
      name: tenant.name,
      tier: tenant.tier as 'free' | 'premium',
      eggsPerTray: tenant.eggsPerTray,
      currency: tenant.currency,
      dbUrl: tenant.dbUrl,
      hasToken: Boolean(tenant.dbAuthToken),
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt,
    },
    members,
  }
}

export async function updateAdminTenantSettings(
  tenantId: string,
  params: { name?: string, tier?: 'free' | 'premium', eggsPerTray?: number, currency?: string },
  operatorEmail: string,
) {
  const controlDb = getControlDb()
  const [existing] = await controlDb
    .select()
    .from(controlSchema.tenants)
    .where(eq(controlSchema.tenants.id, tenantId))

  if (!existing) throw apiError(404, 'not_found')

  const now = new Date().toISOString()
  const updates: Partial<controlSchema.ControlTenantRow> = { updatedAt: now }

  if (params.name !== undefined) updates.name = params.name.trim()
  if (params.tier !== undefined) updates.tier = params.tier
  if (params.eggsPerTray !== undefined) updates.eggsPerTray = params.eggsPerTray
  if (params.currency !== undefined) updates.currency = params.currency.trim().toUpperCase()

  await controlDb
    .update(controlSchema.tenants)
    .set(updates)
    .where(eq(controlSchema.tenants.id, tenantId))

  // Sync to tenant DB farm_settings if accessible
  try {
    const tenantDb = getTenantDrizzleDb(existing.dbUrl, existing.dbAuthToken || undefined)
    const tenantSettingUpdates: Record<string, unknown> = { updatedAt: now }
    if (params.name) tenantSettingUpdates.farmName = params.name.trim()
    if (params.tier) tenantSettingUpdates.tier = params.tier
    if (params.eggsPerTray) tenantSettingUpdates.eggsPerTray = params.eggsPerTray
    if (params.currency) tenantSettingUpdates.currency = params.currency.trim().toUpperCase()

    await tenantDb
      .update(tenantSchema.farmSettings)
      .set(tenantSettingUpdates)
      .where(eq(tenantSchema.farmSettings.id, 'default'))
  }
  catch (e) {
    console.warn('[admin-tenants] could not sync settings to tenant DB:', (e as Error).message)
  }

  await recordAdminAuditLog({
    operatorEmail,
    actionType: 'tenant_settings_update',
    targetId: tenantId,
    summary: `Updated settings for ${existing.name}`,
    details: updates,
  })

  const [updated] = await controlDb
    .select()
    .from(controlSchema.tenants)
    .where(eq(controlSchema.tenants.id, tenantId))

  return { success: true, tenant: updated }
}

export async function testTenantDbConnection(tenantId: string) {
  const controlDb = getControlDb()
  const [tenant] = await controlDb
    .select()
    .from(controlSchema.tenants)
    .where(eq(controlSchema.tenants.id, tenantId))

  if (!tenant) throw apiError(404, 'not_found')

  return await testDatabasePing(tenant.dbUrl, tenant.dbAuthToken || undefined)
}

export async function getAdminFleetMetrics() {
  await ensureControlDbBootstrapped()
  const tursoMetrics = await getTursoOrganizationMetrics()
  const controlDb = getControlDb()

  const allTenants = await controlDb.select().from(controlSchema.tenants)
  const allMemberships = await controlDb.select().from(controlSchema.memberships)
  const pendingInviteRequestsCount = await countPendingInviteRequests()

  return {
    turso: tursoMetrics,
    fleet: {
      totalTenants: allTenants.length,
      totalUsers: allMemberships.length,
      pendingMigrationsCount: 0,
      desyncTenantsCount: 0,
      pendingInviteRequestsCount,
    },
  }
}
