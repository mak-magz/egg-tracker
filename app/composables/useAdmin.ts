import type { FetchOptions } from 'ofetch'
import type { AdminSyncIssueItem, AdminSyncTelemetryItem } from '#shared/types/api'

export type { AdminSyncIssueItem, AdminSyncTelemetryItem }

export interface AdminMetricsResponse {
  turso: {
    status: 'operational' | 'degraded' | 'down'
    activeDatabases: number
    maxDatabases: number
    totalBytesUsed: number
    maxBytesAllowed: number
    region: string
    isLocalDev: boolean
  }
  fleet: {
    totalTenants: number
    totalUsers: number
    pendingMigrationsCount: number
    desyncTenantsCount: number
    pendingInviteRequestsCount: number
  }
}

export interface AdminTenantItem {
  id: string
  name: string
  tier: 'free' | 'premium'
  eggsPerTray: number
  currency: string
  dbUrl: string
  dbType: 'turso' | 'local'
  hasToken: boolean
  memberCount: number
  tursoStatus?: string
  region?: string
  bytesUsed?: number
  createdAt: string
  updatedAt: string
}

export interface AdminTenantsResponse {
  tenants: AdminTenantItem[]
  total: number
  page: number
  limit: number
}

export interface AdminTenantOption {
  id: string
  name: string
}

export interface AdminTenantOptionsResponse {
  options: AdminTenantOption[]
}

export interface AdminTenantMember {
  userId: string
  email: string
  role: string
  createdAt: string
}

export interface AdminTenantDetail {
  tenant: {
    id: string
    name: string
    tier: 'free' | 'premium'
    eggsPerTray: number
    currency: string
    dbUrl: string
    hasToken: boolean
    createdAt: string
    updatedAt: string
  }
  members: AdminTenantMember[]
}

export interface AdminProvisionInput {
  farmName: string
  ownerEmail: string
  tier?: 'free' | 'premium'
  eggsPerTray?: number
  currency?: string
  initialPassword?: string
}

export interface AdminProvisionResponse {
  tenant: {
    id: string
    name: string
    tier: string
    eggsPerTray: number
    currency: string
    dbUrl: string
  }
  owner: {
    userId: string
    email: string
    generatedPassword?: string
  }
}

export interface AdminUpdateTenantInput {
  name?: string
  tier?: 'free' | 'premium'
  eggsPerTray?: number
  currency?: string
}

export interface AdminTestConnectionResponse {
  connected: boolean
  latencyMs: number
  error?: string
}

export interface AdminUserItem {
  uid: string
  email: string
  emailVerified: boolean
  tenantId?: string | null
  farmName?: string | null
  isAdmin?: boolean
  adminRole?: string | null
  adminActive?: boolean | null
  createdAt: string
  lastSignInAt?: string | null
}

export interface AdminUsersResponse {
  users: AdminUserItem[]
  total: number
}

export interface AdminMigrationTenant {
  tenantId: string
  farmName: string
  currentVersion: string
  status: 'up_to_date' | 'pending' | 'error'
  lastError?: string
}

export interface AdminMigrationsResponse {
  systemVersion: string
  fleetSummary: {
    total: number
    upToDate: number
    pending: number
    error: number
  }
  tenants: AdminMigrationTenant[]
}

export interface AdminBatchMigrationResult {
  tenantId: string
  farmName: string
  success: boolean
  version: string
  error?: string
}

export interface AdminBatchMigrationResponse {
  totalMigrated: number
  successful: number
  failed: number
  results: AdminBatchMigrationResult[]
}

export interface AdminSyncTelemetryResponse {
  telemetry: AdminSyncTelemetryItem[]
  total: number
  page: number
  limit: number
}

export interface AdminChangeLogItem {
  version: number
  entityType: string
  entityId: string
  action: 'insert' | 'update' | 'delete'
  deviceId: string
  occurredAt: string
  data: Record<string, unknown>
}

export interface AdminChangeLogResponse {
  changes: AdminChangeLogItem[]
  total: number
  page: number
  limit: number
}

export interface AdminSyncIssuesResponse {
  issues: AdminSyncIssueItem[]
  total: number
  page: number
  limit: number
}

export interface AdminAuditLogItem {
  id: string
  operatorEmail: string
  actionType: string
  targetId: string
  summary: string
  details?: string | null
  createdAt: string
}

export interface AdminAuditLogsResponse {
  logs: AdminAuditLogItem[]
  total: number
  page: number
  limit: number
}

export type AdminInviteCodeStatus = 'active' | 'redeemed' | 'revoked'

export interface AdminInviteCodeItem {
  id: string
  code: string
  email: string | null
  note: string | null
  status: AdminInviteCodeStatus
  redeemedByTenantId: string | null
  redeemedByTenantName: string | null
  redeemedAt: string | null
  expiresAt: string | null
  createdByEmail: string | null
  createdAt: string
}

export interface AdminCreateInviteCodeInput {
  email?: string
  note?: string
  expiresInDays?: number
}

export interface AdminInviteCodesResponse {
  inviteCodes: AdminInviteCodeItem[]
  total: number
  page: number
  limit: number
}

export type InviteRequestStatus = 'pending' | 'issued' | 'dismissed'

export interface AdminInviteRequestItem {
  id: string
  email: string
  farmName: string | null
  status: InviteRequestStatus
  createdAt: string
  reviewedAt: string | null
  reviewedByEmail: string | null
  inviteCodeId: string | null
  inviteCode: string | null
  inviteExpiresAt: string | null
  inviteStatus: AdminInviteCodeStatus | null
}

export interface AdminInviteRequestsResponse {
  items: AdminInviteRequestItem[]
  total: number
  page: number
  limit: number
  pendingCount: number
}

export interface AdminIssueInviteRequestResponse {
  request: AdminInviteRequestItem
  inviteCode: AdminInviteCodeItem
}

export interface AdminDismissInviteRequestResponse {
  request: AdminInviteRequestItem
}

export function useAdmin() {
  const accessDenied = useState<boolean>('admin:accessDenied', () => false)
  const metrics = useState<AdminMetricsResponse | null>('admin:metrics', () => null)
  const metricsLoading = ref(false)
  const metricsError = ref<string | null>(null)

  const tenants = useState<AdminTenantItem[]>('admin:tenants', () => [])
  const tenantsTotal = useState<number>('admin:tenantsTotal', () => 0)
  const tenantsPage = useState<number>('admin:tenantsPage', () => 1)
  const tenantsLimit = useState<number>('admin:tenantsLimit', () => 20)
  const tenantsLoading = ref(false)
  const tenantsError = ref<string | null>(null)
  const tenantFilters = reactive({
    search: '',
    tier: 'all',
  })
  const tenantOptions = useState<AdminTenantOption[]>('admin:tenantOptions', () => [])
  const tenantOptionsLoading = ref(false)

  const inviteCodes = useState<AdminInviteCodeItem[]>('admin:inviteCodes', () => [])
  const inviteCodesTotal = useState<number>('admin:inviteCodesTotal', () => 0)
  const inviteCodesPage = useState<number>('admin:inviteCodesPage', () => 1)
  const inviteCodesLimit = useState<number>('admin:inviteCodesLimit', () => 10)
  const inviteCodesStatus = useState<'all' | AdminInviteCodeStatus>('admin:inviteCodesStatus', () => 'all')
  const inviteCodesLoading = ref(false)
  const inviteCodesError = ref<string | null>(null)

  const inviteRequests = useState<AdminInviteRequestItem[]>('admin:inviteRequests', () => [])
  const inviteRequestsTotal = useState<number>('admin:inviteRequestsTotal', () => 0)
  const inviteRequestsPendingCount = useState<number>('admin:inviteRequestsPendingCount', () => 0)
  const inviteRequestsPage = useState<number>('admin:inviteRequestsPage', () => 1)
  const inviteRequestsLimit = useState<number>('admin:inviteRequestsLimit', () => 20)
  const inviteRequestsStatus = useState<'all' | InviteRequestStatus>('admin:inviteRequestsStatus', () => 'pending')
  const inviteRequestsSearch = useState<string>('admin:inviteRequestsSearch', () => '')
  const inviteRequestsLoading = ref(false)
  const inviteRequestsError = ref<string | null>(null)

  const users = useState<AdminUserItem[]>('admin:users', () => [])
  const usersTotal = useState<number>('admin:usersTotal', () => 0)
  const usersLoading = ref(false)
  const usersError = ref<string | null>(null)
  const userSearch = ref('')

  const migrations = useState<AdminMigrationsResponse | null>('admin:migrations', () => null)
  const migrationsLoading = ref(false)
  const migrationsError = ref<string | null>(null)

  const syncTelemetry = useState<AdminSyncTelemetryItem[]>('admin:syncTelemetry', () => [])
  const syncTelemetryTotal = useState<number>('admin:syncTelemetryTotal', () => 0)
  const syncTelemetryPage = useState<number>('admin:syncTelemetryPage', () => 1)
  const syncTelemetryLimit = useState<number>('admin:syncTelemetryLimit', () => 20)
  const syncLoading = ref(false)
  const syncTelemetryError = ref<string | null>(null)

  const auditLogs = useState<AdminAuditLogItem[]>('admin:auditLogs', () => [])
  const auditTotal = useState<number>('admin:auditTotal', () => 0)
  const auditPage = useState<number>('admin:auditPage', () => 1)
  const auditLimit = useState<number>('admin:auditLimit', () => 50)
  const auditLoading = ref(false)
  const auditError = ref<string | null>(null)

  async function getAuthToken(): Promise<string | null> {
    if (!import.meta.client) return null
    try {
      const auth = useFirebaseAuth()
      if (!auth?.currentUser) return null
      return await auth.currentUser.getIdToken()
    }
    catch {
      return null
    }
  }

  async function adminFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
    type GenericFetch = <R>(url: string, opts?: unknown) => Promise<R>

    if (import.meta.server) {
      const fetcher = useRequestFetch()
      return await (fetcher as unknown as GenericFetch)<T>(path, options)
    }

    const token = await getAuthToken()
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string> || {}),
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }

    return await (globalThis.$fetch as unknown as GenericFetch)<T>(path, {
      ...options,
      headers,
    })
  }

  async function checkAccess(): Promise<{ ok: boolean, reason?: 'forbidden' | 'unauthenticated' | 'error' }> {
    try {
      const res = await adminFetch<AdminMetricsResponse>('/api/admin/metrics')
      metrics.value = res
      accessDenied.value = false
      return { ok: true }
    }
    catch (err: unknown) {
      const e = err as { statusCode?: number }
      if (e?.statusCode === 403) {
        accessDenied.value = true
        return { ok: false, reason: 'forbidden' }
      }
      if (e?.statusCode === 401) {
        return { ok: false, reason: 'unauthenticated' }
      }
      return { ok: false, reason: 'error' }
    }
  }

  async function fetchMetrics(silent = false) {
    if (!silent) metricsLoading.value = true
    metricsError.value = null
    try {
      const res = await adminFetch<AdminMetricsResponse>('/api/admin/metrics')
      metrics.value = res
    }
    catch (err: unknown) {
      metricsError.value = 'Failed to load platform metrics'
      throw err
    }
    finally {
      metricsLoading.value = false
    }
  }

  async function fetchTenants(params?: { page?: number, limit?: number, search?: string, tier?: string }) {
    const page = params?.page ?? tenantsPage.value
    const limit = params?.limit ?? tenantsLimit.value
    const search = params?.search !== undefined ? params.search : tenantFilters.search
    const tier = params?.tier !== undefined ? params.tier : tenantFilters.tier

    tenantsPage.value = page
    tenantsLimit.value = limit
    tenantsLoading.value = true
    tenantsError.value = null
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      })
      if (search?.trim()) query.set('search', search.trim())
      if (tier && tier !== 'all') query.set('tier', tier)

      const res = await adminFetch<AdminTenantsResponse>(`/api/admin/tenants?${query.toString()}`)
      tenants.value = res.tenants
      tenantsTotal.value = res.total
      tenantsPage.value = res.page ?? page
      tenantsLimit.value = res.limit ?? limit
    }
    catch {
      tenantsError.value = 'Failed to load farms'
    }
    finally {
      tenantsLoading.value = false
    }
  }

  async function fetchTenantOptions() {
    tenantOptionsLoading.value = true
    try {
      const res = await adminFetch<AdminTenantOptionsResponse>('/api/admin/tenants/options')
      tenantOptions.value = res.options
    }
    finally {
      tenantOptionsLoading.value = false
    }
  }

  async function fetchTenantDetails(id: string): Promise<AdminTenantDetail> {
    return await adminFetch<AdminTenantDetail>(`/api/admin/tenants/${encodeURIComponent(id)}`)
  }

  async function provisionTenant(input: AdminProvisionInput): Promise<AdminProvisionResponse> {
    return await adminFetch<AdminProvisionResponse>('/api/admin/tenants/provision', {
      method: 'POST',
      body: input,
    })
  }

  async function updateTenantSettings(id: string, input: AdminUpdateTenantInput) {
    return await adminFetch<{ success: boolean }>(`/api/admin/tenants/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: input,
    })
  }

  async function testConnection(id: string): Promise<AdminTestConnectionResponse> {
    return await adminFetch<AdminTestConnectionResponse>(`/api/admin/tenants/${encodeURIComponent(id)}/test-connection`, {
      method: 'POST',
    })
  }

  async function fetchUsers(search?: string) {
    usersLoading.value = true
    usersError.value = null
    try {
      const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''
      const res = await adminFetch<AdminUsersResponse>(`/api/admin/users${qs}`)
      users.value = res.users
      usersTotal.value = res.total
    }
    catch {
      usersError.value = 'Failed to load users'
    }
    finally {
      usersLoading.value = false
    }
  }

  async function assignUser(uid: string, tenantId: string) {
    return await adminFetch<{ success: boolean }>(`/api/admin/users/${encodeURIComponent(uid)}/assign`, {
      method: 'POST',
      body: { tenantId },
    })
  }

  async function reassignUser(uid: string, newTenantId: string) {
    return await adminFetch<{ success: boolean, sessionsRevoked: boolean }>(`/api/admin/users/${encodeURIComponent(uid)}/reassign`, {
      method: 'POST',
      body: { newTenantId },
    })
  }

  async function unlinkUser(uid: string) {
    return await adminFetch<{ success: boolean, wasSoleMember: boolean }>(`/api/admin/users/${encodeURIComponent(uid)}/unlink`, {
      method: 'POST',
    })
  }

  async function resetUserPassword(uid: string) {
    return await adminFetch<{ success: boolean, emailSent: boolean, resetLinkGenerated?: boolean }>(`/api/admin/users/${encodeURIComponent(uid)}/reset-password`, {
      method: 'POST',
    })
  }

  async function fetchInviteCodes(params?: { page?: number, limit?: number, status?: 'all' | AdminInviteCodeStatus }) {
    const page = params?.page ?? inviteCodesPage.value
    const limit = params?.limit ?? inviteCodesLimit.value
    const status = params?.status ?? inviteCodesStatus.value

    inviteCodesPage.value = page
    inviteCodesLimit.value = limit
    inviteCodesStatus.value = status
    inviteCodesLoading.value = true
    inviteCodesError.value = null
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        status,
      })
      const res = await adminFetch<AdminInviteCodesResponse>(`/api/admin/invite-codes?${query.toString()}`)
      inviteCodes.value = res.inviteCodes
      inviteCodesTotal.value = res.total
      inviteCodesPage.value = res.page ?? page
      inviteCodesLimit.value = res.limit ?? limit
    }
    catch {
      inviteCodesError.value = 'Failed to load invite codes'
    }
    finally {
      inviteCodesLoading.value = false
    }
  }

  async function createInviteCode(input: AdminCreateInviteCodeInput) {
    const res = await adminFetch<{ inviteCode: AdminInviteCodeItem }>('/api/admin/invite-codes', {
      method: 'POST',
      body: input,
    })
    inviteCodesPage.value = 1
    await fetchInviteCodes({
      page: 1,
      limit: inviteCodesLimit.value,
      status: inviteCodesStatus.value,
    })
    return res.inviteCode
  }

  async function revokeInviteCode(id: string) {
    const res = await adminFetch<{ success: boolean }>(`/api/admin/invite-codes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
    if (res.success) {
      inviteCodes.value = inviteCodes.value.map(item =>
        item.id === id ? { ...item, status: 'revoked' } : item,
      )
    }
    return res
  }

  async function fetchMigrations() {
    migrationsLoading.value = true
    migrationsError.value = null
    try {
      const res = await adminFetch<AdminMigrationsResponse>('/api/admin/migrations')
      migrations.value = res
    }
    catch {
      migrationsError.value = 'Failed to load migrations'
    }
    finally {
      migrationsLoading.value = false
    }
  }

  async function runBatchMigrations(tenantIds?: string[]): Promise<AdminBatchMigrationResponse> {
    return await adminFetch<AdminBatchMigrationResponse>('/api/admin/migrations/run-all', {
      method: 'POST',
      body: { tenantIds },
    })
  }

  async function runSingleMigration(tenantId: string) {
    return await adminFetch<{ success: boolean, tenantId: string, version: string, error?: string }>('/api/admin/migrations/run-single', {
      method: 'POST',
      body: { tenantId },
    })
  }

  async function fetchSyncTelemetry(params?: { page?: number, limit?: number }) {
    const page = params?.page ?? syncTelemetryPage.value
    const limit = params?.limit ?? syncTelemetryLimit.value

    syncTelemetryPage.value = page
    syncTelemetryLimit.value = limit
    syncLoading.value = true
    syncTelemetryError.value = null
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      })
      const res = await adminFetch<AdminSyncTelemetryResponse>(`/api/admin/sync/telemetry?${query.toString()}`)
      syncTelemetry.value = res.telemetry
      syncTelemetryTotal.value = res.total
      syncTelemetryPage.value = res.page ?? page
      syncTelemetryLimit.value = res.limit ?? limit
    }
    catch {
      syncTelemetryError.value = 'Failed to load sync telemetry'
    }
    finally {
      syncLoading.value = false
    }
  }

  async function fetchChangeLog(tenantId: string, page = 1, limit = 50, entityType?: string, deviceId?: string): Promise<AdminChangeLogResponse> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) })
    if (entityType && entityType !== 'all') query.set('entityType', entityType)
    if (deviceId && deviceId !== 'all') query.set('deviceId', deviceId)
    return await adminFetch<AdminChangeLogResponse>(`/api/admin/sync/tenants/${encodeURIComponent(tenantId)}/change-log?${query.toString()}`)
  }

  async function fetchSyncIssues(tenantId: string, page = 1, limit = 20): Promise<AdminSyncIssuesResponse> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) })
    return await adminFetch<AdminSyncIssuesResponse>(`/api/admin/sync/tenants/${encodeURIComponent(tenantId)}/issues?${query.toString()}`)
  }

  async function prepareFreshSnapshot(tenantId: string) {
    return await adminFetch<{ success: boolean, baseVersion: number, appliedAt: string }>(`/api/admin/sync/tenants/${encodeURIComponent(tenantId)}/snapshot`, {
      method: 'POST',
    })
  }

  async function fetchAuditLogs(page = auditPage.value, limit = auditLimit.value, query?: string) {
    auditPage.value = page
    auditLimit.value = limit
    auditLoading.value = true
    auditError.value = null
    try {
      const q = new URLSearchParams({ page: String(page), limit: String(limit) })
      if (query?.trim()) q.set('query', query.trim())
      const res = await adminFetch<AdminAuditLogsResponse>(`/api/admin/audit-logs?${q.toString()}`)
      auditLogs.value = res.logs
      auditTotal.value = res.total
      auditPage.value = res.page ?? page
      auditLimit.value = res.limit ?? limit
    }
    catch {
      auditError.value = 'Failed to load audit logs'
    }
    finally {
      auditLoading.value = false
    }
  }

  async function fetchInviteRequests(
    page = inviteRequestsPage.value,
    limit = inviteRequestsLimit.value,
    status = inviteRequestsStatus.value,
    search = inviteRequestsSearch.value,
  ) {
    inviteRequestsPage.value = page
    inviteRequestsLimit.value = limit
    inviteRequestsStatus.value = status
    inviteRequestsSearch.value = search
    inviteRequestsLoading.value = true
    inviteRequestsError.value = null
    try {
      const q = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        status,
      })
      if (search.trim()) q.set('search', search.trim())
      const res = await adminFetch<AdminInviteRequestsResponse>(`/api/admin/invite-requests?${q.toString()}`)
      inviteRequests.value = res.items
      inviteRequestsTotal.value = res.total
      inviteRequestsPendingCount.value = res.pendingCount
      inviteRequestsPage.value = res.page ?? page
      inviteRequestsLimit.value = res.limit ?? limit
      if (metrics.value) {
        metrics.value.fleet.pendingInviteRequestsCount = res.pendingCount
      }
    }
    catch {
      inviteRequestsError.value = 'Failed to load invite requests'
    }
    finally {
      inviteRequestsLoading.value = false
    }
  }

  async function issueInviteRequest(id: string, input?: { expiresInDays?: number, note?: string }): Promise<AdminIssueInviteRequestResponse> {
    const res = await adminFetch<AdminIssueInviteRequestResponse>(`/api/admin/invite-requests/${encodeURIComponent(id)}/issue`, {
      method: 'POST',
      body: input ?? {},
    })
    inviteRequests.value = inviteRequests.value.map(item => (item.id === id ? res.request : item))
    inviteRequestsPendingCount.value = Math.max(0, inviteRequestsPendingCount.value - 1)
    if (metrics.value) {
      metrics.value.fleet.pendingInviteRequestsCount = Math.max(0, metrics.value.fleet.pendingInviteRequestsCount - 1)
    }
    return res
  }

  async function dismissInviteRequest(id: string): Promise<AdminDismissInviteRequestResponse> {
    const res = await adminFetch<AdminDismissInviteRequestResponse>(`/api/admin/invite-requests/${encodeURIComponent(id)}/dismiss`, {
      method: 'POST',
      body: {},
    })
    inviteRequests.value = inviteRequests.value.map(item => (item.id === id ? res.request : item))
    inviteRequestsPendingCount.value = Math.max(0, inviteRequestsPendingCount.value - 1)
    if (metrics.value) {
      metrics.value.fleet.pendingInviteRequestsCount = Math.max(0, metrics.value.fleet.pendingInviteRequestsCount - 1)
    }
    return res
  }

  return {
    accessDenied,
    metrics,
    metricsLoading,
    metricsError,
    tenants,
    tenantsTotal,
    tenantsPage,
    tenantsLimit,
    tenantsLoading,
    tenantsError,
    tenantFilters,
    tenantOptions,
    tenantOptionsLoading,
    inviteCodes,
    inviteCodesTotal,
    inviteCodesPage,
    inviteCodesLimit,
    inviteCodesStatus,
    inviteCodesLoading,
    inviteCodesError,
    fetchInviteCodes,
    createInviteCode,
    revokeInviteCode,
    inviteRequests,
    inviteRequestsTotal,
    inviteRequestsPendingCount,
    inviteRequestsPage,
    inviteRequestsLimit,
    inviteRequestsStatus,
    inviteRequestsSearch,
    inviteRequestsLoading,
    inviteRequestsError,
    fetchInviteRequests,
    issueInviteRequest,
    dismissInviteRequest,
    users,
    usersTotal,
    usersLoading,
    usersError,
    userSearch,
    migrations,
    migrationsLoading,
    migrationsError,
    syncTelemetry,
    syncTelemetryTotal,
    syncTelemetryPage,
    syncTelemetryLimit,
    syncLoading,
    syncTelemetryError,
    auditLogs,
    auditTotal,
    auditPage,
    auditLimit,
    auditLoading,
    auditError,
    checkAccess,
    fetchMetrics,
    fetchTenants,
    fetchTenantOptions,
    fetchTenantDetails,
    provisionTenant,
    updateTenantSettings,
    testConnection,
    fetchUsers,
    assignUser,
    reassignUser,
    unlinkUser,
    resetUserPassword,
    fetchMigrations,
    runBatchMigrations,
    runSingleMigration,
    fetchSyncTelemetry,
    fetchChangeLog,
    fetchSyncIssues,
    prepareFreshSnapshot,
    fetchAuditLogs,
  }
}
