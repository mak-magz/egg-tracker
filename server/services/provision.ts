import { randomUUID } from 'node:crypto'
import { createClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import * as controlSchema from '../db/schema/control'
import {
  ensureControlDbBootstrapped,
  ensureTenantDbBootstrapped,
  getControlDb,
  initTenantDbSchema,
  resolveLibsqlUrl,
} from '../db/turso'
import { isProductionEnv } from '../utils/env'
import { apiError } from '../utils/errors'

export interface ProvisionTenantParams {
  farmName: string
  currency?: string
  eggsPerTray?: number
  ownerEmail: string
  ownerUid: string
  tier?: 'free' | 'premium'
}

export interface ProvisionTenantResult {
  tenantId: string
  dbUrl: string
}

export function isDatabaseAuthToken(token: string): boolean {
  try {
    const parts = token.split('.')
    if (parts.length !== 3 || !parts[1]) return false
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    // Turso database tokens contain 'rid' (resource id) and/or 'a' (action permissions like rw).
    // Platform API tokens do not contain 'rid' or 'a'.
    return Boolean(payload.rid || payload.a)
  }
  catch {
    return false
  }
}

async function deleteTursoDatabaseBestEffort(tursoOrg: string, tursoApiToken: string, dbName: string): Promise<void> {
  try {
    const res = await fetch(
      `https://api.turso.tech/v1/organizations/${tursoOrg}/databases/${dbName}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tursoApiToken}` },
      },
    )
    if (!res.ok && res.status !== 404) {
      console.warn(`[provision] Compensating Turso database delete returned status=${res.status}`)
    }
  }
  catch {
    console.warn('[provision] Compensating Turso database delete failed due to network error')
  }
}

interface CreatedTursoDb {
  dbUrl: string
  dbAuthToken: string
  dbName?: string
  tursoOrg?: string
  tursoApiToken?: string
}

async function createTenantTursoDatabase(tenantId: string): Promise<CreatedTursoDb> {
  const prod = isProductionEnv()
  const fallbackLocal = () => ({
    dbUrl: resolveLibsqlUrl(`file:local-tenant-${tenantId}.db`),
    dbAuthToken: '',
  })

  const tursoApiToken = process.env.TURSO_API_TOKEN?.trim()
  const tursoOrg = process.env.TURSO_ORG?.trim()
  let tursoGroup = process.env.TURSO_GROUP?.trim() || 'default'

  if (!tursoApiToken || !tursoOrg) {
    if (prod) {
      console.error('[provision] Missing TURSO_API_TOKEN or TURSO_ORG in production')
      throw apiError(503, 'internal', 'Cloud database provisioning is currently unavailable.')
    }
    return fallbackLocal()
  }

  if (isDatabaseAuthToken(tursoApiToken)) {
    console.warn(
      '[provision] TURSO_API_TOKEN is a database token, not a Turso Platform API token.',
    )
    if (prod) {
      throw apiError(503, 'internal', 'Cloud database provisioning is misconfigured.')
    }
    return fallbackLocal()
  }

  const dbName = `tamago-${tenantId.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 24)}`
  const requestCreateDb = (group: string) =>
    fetch(`https://api.turso.tech/v1/organizations/${tursoOrg}/databases`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${tursoApiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: dbName, group }),
    })

  let createRes: Response
  try {
    createRes = await requestCreateDb(tursoGroup)
  }
  catch {
    console.error('[provision] Turso database create request failed (network error)')
    if (prod) {
      throw apiError(503, 'internal', 'Cloud database provisioning failed. Please try again.')
    }
    return fallbackLocal()
  }

  // If the configured group (e.g. 'default') does not exist in the Turso org, discover the first available group
  if (!createRes.ok && createRes.status !== 409) {
    try {
      const groupsRes = await fetch(`https://api.turso.tech/v1/organizations/${tursoOrg}/groups`, {
        headers: { Authorization: `Bearer ${tursoApiToken}` },
      })
      if (groupsRes.ok) {
        const groupsJson = (await groupsRes.json()) as { groups?: Array<{ name?: string }> }
        const firstGroup = groupsJson.groups?.[0]?.name
        if (firstGroup && firstGroup !== tursoGroup) {
          tursoGroup = firstGroup
          createRes = await requestCreateDb(tursoGroup)
        }
      }
    }
    catch {
      // Ignore group discovery error and handle original createRes below
    }
  }

  let hostname: string | undefined
  let createdFreshDb = false
  if (createRes.status === 409) {
    // Database already exists from an earlier attempt; fetch its hostname
    try {
      const getRes = await fetch(`https://api.turso.tech/v1/organizations/${tursoOrg}/databases/${dbName}`, {
        headers: { Authorization: `Bearer ${tursoApiToken}` },
      })
      if (getRes.ok) {
        const getJson = (await getRes.json()) as { database?: { Hostname?: string } }
        hostname = getJson.database?.Hostname
      }
      else {
        console.warn(`[provision] Turso database lookup returned status=${getRes.status}`)
      }
    }
    catch {
      console.warn('[provision] Turso database lookup failed due to network error')
    }
  }
  else if (createRes.ok) {
    const createJson = (await createRes.json()) as { database?: { Hostname?: string } }
    hostname = createJson.database?.Hostname
    createdFreshDb = true
  }
  else {
    console.warn(`[provision] Failed to create Turso database (status=${createRes.status}).`)
    if (prod) {
      throw apiError(503, 'internal', 'Cloud database provisioning failed. Please try again.')
    }
    return fallbackLocal()
  }

  if (!hostname) {
    console.warn('[provision] Turso API did not return a database Hostname.')
    if (createdFreshDb) {
      await deleteTursoDatabaseBestEffort(tursoOrg, tursoApiToken, dbName)
    }
    if (prod) {
      throw apiError(503, 'internal', 'Cloud database provisioning failed. Please try again.')
    }
    return fallbackLocal()
  }

  let tokenRes: Response
  try {
    tokenRes = await fetch(
      `https://api.turso.tech/v1/organizations/${tursoOrg}/databases/${dbName}/auth/tokens`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tursoApiToken}` },
      },
    )
  }
  catch {
    console.warn('[provision] Failed to mint Turso database token (network error).')
    if (createdFreshDb) {
      await deleteTursoDatabaseBestEffort(tursoOrg, tursoApiToken, dbName)
    }
    if (prod) {
      throw apiError(503, 'internal', 'Cloud database provisioning failed. Please try again.')
    }
    return fallbackLocal()
  }

  if (!tokenRes.ok) {
    console.warn(`[provision] Failed to mint Turso database token (status=${tokenRes.status}).`)
    if (createdFreshDb) {
      await deleteTursoDatabaseBestEffort(tursoOrg, tursoApiToken, dbName)
    }
    if (prod) {
      throw apiError(503, 'internal', 'Cloud database provisioning failed. Please try again.')
    }
    return fallbackLocal()
  }

  const tokenJson = (await tokenRes.json()) as { jwt?: string }
  if (!tokenJson.jwt) {
    console.warn('[provision] Turso API did not return a database JWT.')
    if (createdFreshDb) {
      await deleteTursoDatabaseBestEffort(tursoOrg, tursoApiToken, dbName)
    }
    if (prod) {
      throw apiError(503, 'internal', 'Cloud database provisioning failed. Please try again.')
    }
    return fallbackLocal()
  }

  return {
    dbUrl: `libsql://${hostname}`,
    dbAuthToken: tokenJson.jwt,
    dbName,
    tursoOrg,
    tursoApiToken,
  }
}

export async function provisionTenantFarm(params: ProvisionTenantParams): Promise<ProvisionTenantResult> {
  await ensureControlDbBootstrapped()
  const controlDb = getControlDb()

  // 1. Check if user is already associated with a farm in Control DB
  const [existingMembership] = await controlDb
    .select()
    .from(controlSchema.memberships)
    .where(eq(controlSchema.memberships.userId, params.ownerUid))

  if (existingMembership) {
    const [existingTenant] = await controlDb
      .select()
      .from(controlSchema.tenants)
      .where(eq(controlSchema.tenants.id, existingMembership.tenantId))
    if (existingTenant) {
      const resolvedUrl = resolveLibsqlUrl(existingTenant.dbUrl)
      if (resolvedUrl !== existingTenant.dbUrl) {
        await controlDb
          .update(controlSchema.tenants)
          .set({ dbUrl: resolvedUrl, updatedAt: new Date().toISOString() })
          .where(eq(controlSchema.tenants.id, existingTenant.id))
      }
      await ensureTenantDbBootstrapped(resolvedUrl, existingTenant.dbAuthToken || undefined)
      return { tenantId: existingTenant.id, dbUrl: resolvedUrl }
    }
    // Remove orphaned membership row if tenant record was missing
    await controlDb
      .delete(controlSchema.memberships)
      .where(eq(controlSchema.memberships.id, existingMembership.id))
  }

  // 2. Create isolated Turso / local database for tenant
  const tenantId = randomUUID()
  const createdDb = await createTenantTursoDatabase(tenantId)
  const { dbUrl, dbAuthToken } = createdDb
  const now = new Date().toISOString()
  const farmName = params.farmName.trim()
  const currency = params.currency || 'PHP'
  const eggsPerTray = params.eggsPerTray ?? 30
  const tier = params.tier || 'premium'

  // 3. Initialize tenant DB schema & bootstrap farm_settings, then register Control DB atomically
  try {
    const rawTenantClient = createClient({ url: dbUrl, authToken: dbAuthToken || undefined })
    try {
      await initTenantDbSchema(rawTenantClient)

      // 4. Bootstrap farm settings in tenant database
      await rawTenantClient.execute({
        sql: `INSERT OR REPLACE INTO farm_settings (id, farm_name, eggs_per_tray, currency, device_id, tier, onboarding_completed, created_at, updated_at) VALUES ('default', ?, ?, ?, 'CLOUD', ?, 1, ?, ?)`,
        args: [farmName, eggsPerTray, currency, tier, now, now],
      })
    }
    finally {
      rawTenantClient.close()
    }

    // 5. Register tenant & owner membership atomically in Control DB
    await controlDb.transaction(async (tx) => {
      await tx.insert(controlSchema.tenants).values({
        id: tenantId,
        name: farmName,
        currency,
        eggsPerTray,
        dbUrl,
        dbAuthToken,
        tier,
        createdAt: now,
        updatedAt: now,
      })

      await tx.insert(controlSchema.memberships).values({
        id: randomUUID(),
        tenantId,
        userId: params.ownerUid,
        createdAt: now,
        updatedAt: now,
      })
    })
  }
  catch (err) {
    // Compensating cleanup if tenant DB init or Control DB registration fails
    await controlDb
      .delete(controlSchema.tenants)
      .where(eq(controlSchema.tenants.id, tenantId))
      .catch(() => {})

    if (dbUrl.startsWith('libsql://') && createdDb.dbName && createdDb.tursoOrg && createdDb.tursoApiToken) {
      await deleteTursoDatabaseBestEffort(createdDb.tursoOrg, createdDb.tursoApiToken, createdDb.dbName)
    }
    throw err
  }

  return { tenantId, dbUrl }
}
