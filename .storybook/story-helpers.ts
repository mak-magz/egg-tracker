import { markRaw, provide, reactive, ref } from 'vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { PageRouteSymbol } from '#app/components/injections'
import type {
  AddClientResponse,
  Client,
  CloseOrderRequest,
  CreateOrderRequest,
  CreateOrderResponse,
  CreateSaleRequest,
  CreateSaleResponse,
  DeliverOrderRequest,
  DeliverOrderResponse,
  DiscardMutationResult,
  FailedOutboxMutation,
  FarmSize,
  FarmSummary,
  LocalDataSummary,
  MeResponse,
  Order,
  OrderChangeResponse,
  OrderDelivery,
  OrderDetail,
  OrderManualStatus,
  OrderResponse,
  OrdersListResponse,
  ProductionDay,
  ProductionDayResponse,
  ProductionDaysResponse,
  Sale,
  SaleChangeResponse,
  SaleResponse,
  SalesListResponse,
  SizeChangeResponse,
  SizesResponse,
  UpdateOrderRequest,
  UpdateSaleRequest,
  VoidSaleResponse,
} from '#shared/types/api'
import { computeLineTotal } from '#shared/utils/price'
import { orderAfterVoid } from '#shared/utils/order-status'
import type {
  AdminAuditLogItem,
  AdminChangeLogItem,
  AdminInviteCodeItem,
  AdminMetricsResponse,
  AdminMigrationsResponse,
  AdminSyncIssueItem,
  AdminSyncTelemetryItem,
  AdminTenantDetail,
  AdminTenantItem,
  AdminUserItem,
} from '../app/composables/useAdmin'
import type { OrderApi, OrderInput, DeliverInput, OrderResult } from '../app/utils/order-mutations'
import type { SaleApi, SaleInput, SaleResult } from '../app/utils/sale-mutations'
import type { OrderMutations } from '../app/composables/useOrderMutations'
import type { SaleMutations } from '../app/composables/useSaleMutations'
import { defaultSalesFilters } from '../app/composables/useSales'
import { useSync } from '../app/composables/useSync'
import { useLocalReplaceGuard } from '../app/composables/useLocalReplaceGuard'
import { TIER_COOKIE_NAME } from '../app/composables/useTier'
import { localWorker } from '../app/local/client'
import { createLocalFetchError, localRouter } from '../app/local/router'
import { syncEngine, type SyncEngineState } from '../app/local/sync'
import { defaultOrdersFilters } from '../app/utils/order-list'

export const STORY_FARM_ID = 'story-farm'

export const STORY_SIZES: FarmSize[] = [
  { id: 'size-small', name: 'Small', sortOrder: 0, colorSlot: 0, active: true, defaultPrice: 195 },
  { id: 'size-medium', name: 'Medium', sortOrder: 1, colorSlot: 1, active: true, defaultPrice: 215 },
  { id: 'size-large', name: 'Large', sortOrder: 2, colorSlot: 2, active: true, defaultPrice: 240 },
  { id: 'size-jumbo', name: 'Jumbo', sortOrder: 3, colorSlot: 3, active: true, defaultPrice: 270 },
  { id: 'size-peewee', name: 'Peewee', sortOrder: 4, colorSlot: 4, active: false, defaultPrice: 170 },
]

export const STORY_FARM: FarmSummary = {
  id: STORY_FARM_ID,
  name: 'Sunrise Egg Farm',
  eggsPerTray: 30,
  currency: 'PHP',
  onboardingCompleted: true,
  sizes: STORY_SIZES,
}

export const STORY_ME: MeResponse = {
  email: 'owner@sunrise-eggs.test',
  farm: STORY_FARM,
  tier: 'premium',
  isFree: false,
}

export const STORY_CLIENTS: Client[] = [
  {
    id: 'client-nena',
    name: 'Aling Nena Store',
    phone: '+63 917 555 0101',
    defaultPrice: 235,
    active: true,
    version: 1,
  },
  {
    id: 'client-bayan',
    name: 'Bayan Public Market',
    phone: '+63 918 555 0202',
    defaultPrice: 230,
    active: true,
    version: 1,
  },
  {
    id: 'client-marco',
    name: 'Chef Marco Bakery',
    phone: null,
    defaultPrice: null,
    active: true,
    version: 1,
  },
  {
    id: 'client-old',
    name: 'Old Corner Sari-Sari',
    phone: '+63 919 555 0303',
    defaultPrice: 220,
    active: false,
    version: 2,
  },
]

export const STORY_PRODUCTION_DAYS: ProductionDay[] = [
  {
    date: '2026-11-30',
    good: [
      { sizeId: 'size-small', eggs: 180 },
      { sizeId: 'size-medium', eggs: 360 },
      { sizeId: 'size-large', eggs: 420 },
      { sizeId: 'size-jumbo', eggs: 150 },
    ],
    goodTotal: 1110,
    rejects: 24,
  },
  {
    date: '2026-11-29',
    good: [
      { sizeId: 'size-small', eggs: 150 },
      { sizeId: 'size-medium', eggs: 330 },
      { sizeId: 'size-large', eggs: 390 },
      { sizeId: 'size-jumbo', eggs: 150 },
    ],
    goodTotal: 1020,
    rejects: 15,
  },
]

export const STORY_ORDERS: Order[] = [
  {
    id: 'order-1',
    orderNumber: 104,
    clientId: 'client-nena',
    orderDate: '2026-11-29',
    wantedBy: '2026-12-02',
    status: 'partially_fulfilled',
    closedShortAt: null,
    cancelledAt: null,
    convertedFromSaleNumber: null,
    lines: [
      { sizeId: 'size-large', orderedEggs: 300, deliveredEggs: 180, remainingEggs: 120, droppedEggs: 0, pricePerTray: 240, lineTotal: 2400 },
      { sizeId: 'size-medium', orderedEggs: 150, deliveredEggs: 150, remainingEggs: 0, droppedEggs: 0, pricePerTray: 215, lineTotal: 1075 },
    ],
    orderTotal: 3475,
    deliveryCount: 1,
    voidedDeliveryCount: 0,
    version: 2,
  },
  {
    id: 'order-2',
    orderNumber: 105,
    clientId: 'client-bayan',
    orderDate: '2026-11-30',
    wantedBy: '2026-12-01',
    status: 'ready',
    closedShortAt: null,
    cancelledAt: null,
    convertedFromSaleNumber: null,
    lines: [
      { sizeId: 'size-jumbo', orderedEggs: 240, deliveredEggs: 0, remainingEggs: 240, droppedEggs: 0, pricePerTray: 270, lineTotal: 2160 },
    ],
    orderTotal: 2160,
    deliveryCount: 0,
    voidedDeliveryCount: 0,
    version: 1,
  },
  {
    id: 'order-closed-short',
    orderNumber: 103,
    clientId: 'client-marco',
    orderDate: '2026-11-28',
    wantedBy: null,
    status: 'fulfilled',
    closedShortAt: '2026-11-29',
    cancelledAt: null,
    convertedFromSaleNumber: null,
    lines: [
      { sizeId: 'size-small', orderedEggs: 180, deliveredEggs: 120, remainingEggs: 0, droppedEggs: 60, pricePerTray: 195, lineTotal: 1170 },
    ],
    orderTotal: 1170,
    deliveryCount: 1,
    voidedDeliveryCount: 0,
    version: 2,
  },
  {
    id: 'order-cancelled',
    orderNumber: 102,
    clientId: 'client-bayan',
    orderDate: '2026-11-27',
    wantedBy: '2026-11-30',
    status: 'cancelled',
    closedShortAt: null,
    cancelledAt: '2026-11-28',
    convertedFromSaleNumber: null,
    lines: [
      { sizeId: 'size-large', orderedEggs: 120, deliveredEggs: 0, remainingEggs: 0, droppedEggs: 0, pricePerTray: 240, lineTotal: 960 },
    ],
    orderTotal: 960,
    deliveryCount: 0,
    voidedDeliveryCount: 0,
    version: 2,
  },
]

export const STORY_ORDER_DELIVERIES: Record<string, OrderDelivery[]> = {
  'order-1': [
    {
      saleId: 'sale-1',
      saleNumber: 208,
      deliveredDate: '2026-11-30',
      voidedAt: null,
      lines: [
        { sizeId: 'size-large', eggs: 180 },
        { sizeId: 'size-medium', eggs: 150 },
      ],
    },
  ],
  'order-closed-short': [
    {
      saleId: 'sale-3',
      saleNumber: 207,
      deliveredDate: '2026-11-29',
      voidedAt: null,
      lines: [
        { sizeId: 'size-small', eggs: 120 },
      ],
    },
  ],
}

export const STORY_SALES: Sale[] = [
  {
    id: 'sale-1',
    saleNumber: 208,
    clientId: 'client-nena',
    orderId: 'order-1',
    orderNumber: 104,
    type: 'delivery',
    saleDate: '2026-11-30',
    voidedAt: null,
    version: 1,
    lines: [
      { sizeId: 'size-large', eggs: 180, pricePerTray: 240, lineTotal: 1440 },
      { sizeId: 'size-medium', eggs: 150, pricePerTray: 215, lineTotal: 1075 },
    ],
    saleTotal: 2515,
  },
  {
    id: 'sale-2',
    saleNumber: 209,
    clientId: null,
    orderId: null,
    orderNumber: null,
    type: 'on_site',
    saleDate: '2026-11-30',
    voidedAt: null,
    version: 1,
    lines: [
      { sizeId: 'size-small', eggs: 60, pricePerTray: 195, lineTotal: 390 },
    ],
    saleTotal: 390,
  },
  {
    id: 'sale-3',
    saleNumber: 207,
    clientId: 'client-marco',
    orderId: 'order-closed-short',
    orderNumber: 103,
    type: 'delivery',
    saleDate: '2026-11-29',
    voidedAt: null,
    version: 1,
    lines: [
      { sizeId: 'size-small', eggs: 120, pricePerTray: 195, lineTotal: 780 },
    ],
    saleTotal: 780,
  },
]

export const STORY_FAILED_MUTATIONS: FailedOutboxMutation[] = [
  {
    id: 'mut-1',
    seq: 42,
    type: 'sale.update',
    entityLabel: 'Sale #208 · Aling Nena Store',
    detailLabel: '6 trays Large, 5 trays Medium · Nov 30',
    errorCode: 'conflict',
    errorMessage: 'Sale #208 was already edited on another device (version mismatch).',
    createdAt: '2026-11-30T14:22:00.000Z',
  },
  {
    id: 'mut-2',
    seq: 43,
    type: 'order.deliver',
    entityLabel: 'Order #105 · Bayan Public Market',
    detailLabel: '8 trays Jumbo · Nov 30',
    errorCode: 'conflict',
    errorMessage: 'Order #105 was modified remotely before this delivery synced.',
    createdAt: '2026-11-30T15:05:00.000Z',
  },
]

export const STORY_LOCAL_SUMMARY: LocalDataSummary = {
  hasData: true,
  productionDays: 14,
  clients: 6,
  orders: 4,
  sales: 18,
  customSizesCount: 2,
  pendingOutboxCount: 3,
  failedOutboxCount: 1,
  farmName: 'Sunrise Egg Farm (Offline)',
  ownerUid: null,
}

export const STORY_ADMIN_METRICS: AdminMetricsResponse = {
  turso: {
    status: 'operational',
    activeDatabases: 18,
    maxDatabases: 500,
    totalBytesUsed: 48 * 1024 * 1024,
    maxBytesAllowed: 9 * 1024 * 1024 * 1024,
    region: 'sin (Singapore)',
    isLocalDev: false,
  },
  fleet: {
    totalTenants: 18,
    totalUsers: 24,
    pendingMigrationsCount: 2,
    desyncTenantsCount: 1,
    pendingInviteRequestsCount: 0,
  },
}

export const STORY_ADMIN_TENANTS: AdminTenantItem[] = [
  {
    id: 'tenant-sunrise',
    name: 'Sunrise Egg Farm',
    tier: 'premium',
    eggsPerTray: 30,
    currency: 'PHP',
    dbUrl: 'libsql://sunrise-tamago.turso.io',
    dbType: 'turso',
    hasToken: true,
    memberCount: 2,
    tursoStatus: 'active',
    region: 'sin',
    bytesUsed: 4_850_000,
    createdAt: '2026-08-14T08:00:00.000Z',
    updatedAt: '2026-11-30T09:15:00.000Z',
  },
  {
    id: 'tenant-golden',
    name: 'Golden Yolk Poultry',
    tier: 'premium',
    eggsPerTray: 24,
    currency: 'USD',
    dbUrl: 'libsql://golden-tamago.turso.io',
    dbType: 'turso',
    hasToken: true,
    memberCount: 1,
    tursoStatus: 'active',
    region: 'iad',
    bytesUsed: 2_120_000,
    createdAt: '2026-09-20T10:30:00.000Z',
    updatedAt: '2026-11-29T16:40:00.000Z',
  },
  {
    id: 'tenant-barnside-free',
    name: 'Magz Backyard Flock',
    tier: 'free',
    eggsPerTray: 30,
    currency: 'PHP',
    dbUrl: 'file:local-tenant-barnside.db',
    dbType: 'local',
    hasToken: false,
    memberCount: 1,
    createdAt: '2026-11-01T06:00:00.000Z',
    updatedAt: '2026-11-28T11:20:00.000Z',
  },
]

export const STORY_ADMIN_TENANT_DETAILS: Record<string, AdminTenantDetail> = {
  'tenant-sunrise': {
    tenant: {
      id: 'tenant-sunrise',
      name: 'Sunrise Egg Farm',
      tier: 'premium',
      eggsPerTray: 30,
      currency: 'PHP',
      dbUrl: 'libsql://sunrise-tamago.turso.io',
      hasToken: true,
      createdAt: '2026-08-14T08:00:00.000Z',
      updatedAt: '2026-11-30T09:15:00.000Z',
    },
    members: [
      {
        userId: 'uid-owner-1',
        email: 'owner@sunrise-eggs.test',
        role: 'owner',
        createdAt: '2026-08-14T08:00:00.000Z',
      },
      {
        userId: 'uid-helper-2',
        email: 'barn@sunrise-eggs.test',
        role: 'member',
        createdAt: '2026-10-02T07:10:00.000Z',
      },
    ],
  },
}

export const STORY_ADMIN_INVITE_CODES: AdminInviteCodeItem[] = [
  {
    id: 'inv-1',
    code: 'TMG-SUNR-4821',
    email: 'newfarm@example.com',
    note: 'Laguna partner onboarding',
    status: 'active',
    redeemedByTenantId: null,
    redeemedByTenantName: null,
    redeemedAt: null,
    expiresAt: '2026-12-20T00:00:00.000Z',
    createdByEmail: 'operator@tamago.farm',
    createdAt: '2026-11-28T09:00:00.000Z',
  },
  {
    id: 'inv-2',
    code: 'TMG-GOLD-1094',
    email: 'owner@goldenyolk.test',
    note: 'Batch 2',
    status: 'redeemed',
    redeemedByTenantId: 'tenant-golden',
    redeemedByTenantName: 'Golden Yolk Poultry',
    redeemedAt: '2026-09-20T10:30:00.000Z',
    expiresAt: '2026-10-20T00:00:00.000Z',
    createdByEmail: 'operator@tamago.farm',
    createdAt: '2026-09-18T11:00:00.000Z',
  },
  {
    id: 'inv-3',
    code: 'TMG-OLDX-9902',
    email: null,
    note: 'Revoked test code',
    status: 'revoked',
    redeemedByTenantId: null,
    redeemedByTenantName: null,
    redeemedAt: null,
    expiresAt: null,
    createdByEmail: 'operator@tamago.farm',
    createdAt: '2026-10-12T08:00:00.000Z',
  },
]

export const STORY_ADMIN_USERS: AdminUserItem[] = [
  {
    uid: 'uid-owner-1',
    email: 'owner@sunrise-eggs.test',
    emailVerified: true,
    tenantId: 'tenant-sunrise',
    farmName: 'Sunrise Egg Farm',
    isAdmin: false,
    createdAt: '2026-08-14T08:00:00.000Z',
    lastSignInAt: '2026-11-30T11:00:00.000Z',
  },
  {
    uid: 'uid-unlinked-2',
    email: 'pending.farmer@example.com',
    emailVerified: false,
    tenantId: null,
    farmName: null,
    isAdmin: false,
    createdAt: '2026-11-29T13:15:00.000Z',
    lastSignInAt: null,
  },
  {
    uid: 'uid-admin-1',
    email: 'operator@tamago.farm',
    emailVerified: true,
    tenantId: null,
    farmName: null,
    isAdmin: true,
    adminRole: 'super_admin',
    adminActive: true,
    createdAt: '2026-08-01T00:00:00.000Z',
    lastSignInAt: '2026-11-30T17:45:00.000Z',
  },
]

export const STORY_ADMIN_MIGRATIONS: AdminMigrationsResponse = {
  systemVersion: '0014_orders_closed_short',
  fleetSummary: {
    total: 3,
    upToDate: 1,
    pending: 1,
    error: 1,
  },
  tenants: [
    {
      tenantId: 'tenant-sunrise',
      farmName: 'Sunrise Egg Farm',
      currentVersion: '0014_orders_closed_short',
      status: 'up_to_date',
    },
    {
      tenantId: 'tenant-golden',
      farmName: 'Golden Yolk Poultry',
      currentVersion: '0013_sync_outbox_device',
      status: 'pending',
    },
    {
      tenantId: 'tenant-valley',
      farmName: 'Valley Crest Layer',
      currentVersion: '0012_sales_void_idx',
      status: 'error',
      lastError: 'SQLITE_BUSY: remote replica lock timeout',
    },
  ],
}

export const STORY_ADMIN_SYNC_TELEMETRY: AdminSyncTelemetryItem[] = [
  {
    tenantId: 'tenant-sunrise',
    farmName: 'Sunrise Egg Farm',
    changeLogVersion: 148,
    activeDevices30d: 2,
    lastPush: { timestamp: '2026-11-30T16:40:00.000Z', deviceId: 'dev-barn-01' },
    lastPull: { timestamp: '2026-11-30T16:42:00.000Z', deviceId: 'dev-office-02' },
    health: 'synced',
    unresolvedRejectionCount: 0,
  },
  {
    tenantId: 'tenant-golden',
    farmName: 'Golden Yolk Poultry',
    changeLogVersion: 73,
    activeDevices30d: 1,
    lastPush: { timestamp: '2026-11-29T09:10:00.000Z', deviceId: 'dev-pixel-9' },
    lastPull: { timestamp: '2026-11-29T09:12:00.000Z', deviceId: 'dev-pixel-9' },
    health: 'conflict',
    unresolvedRejectionCount: 2,
  },
  {
    tenantId: 'tenant-valley',
    farmName: 'Valley Crest Layer',
    changeLogVersion: 12,
    activeDevices30d: 0,
    lastPush: null,
    lastPull: null,
    health: 'idle',
    unresolvedRejectionCount: 0,
  },
  {
    tenantId: 'tenant-ridge',
    farmName: 'Ridgeview Coop',
    changeLogVersion: 31,
    activeDevices30d: 1,
    lastPush: { timestamp: '2026-11-30T04:00:00.000Z', deviceId: 'dev-tablet-1' },
    lastPull: null,
    health: 'error',
    unresolvedRejectionCount: 1,
  },
]

export const STORY_ADMIN_CHANGELOG: AdminChangeLogItem[] = [
  {
    version: 148,
    entityType: 'sales',
    entityId: 'sale-1',
    action: 'insert',
    deviceId: 'dev-barn-01',
    occurredAt: '2026-11-30T16:40:00.000Z',
    data: { saleNumber: 208, type: 'delivery', saleTotal: 2515 },
  },
  {
    version: 147,
    entityType: 'production',
    entityId: '2026-11-30:size-large',
    action: 'update',
    deviceId: 'dev-barn-01',
    occurredAt: '2026-11-30T08:12:00.000Z',
    data: { producedOn: '2026-11-30', sizeId: 'size-large', eggs: 420 },
  },
]

export const STORY_ADMIN_SYNC_ISSUES: AdminSyncIssueItem[] = [
  {
    id: 'issue-1',
    mutationId: 'mut-golden-1',
    deviceId: 'dev-pixel-9',
    mutationType: 'sale.update',
    entityRef: 'sale-99',
    errorCode: 'conflict',
    reason: 'sale_changed',
    error: 'Version 2 expected, server at version 3',
    occurredAt: '2026-11-29T09:05:00.000Z',
    rejectedAt: '2026-11-29T09:10:00.000Z',
    resolvedAt: null,
    payload: { id: 'sale-99', version: 2 },
  },
]

export const STORY_ADMIN_AUDIT_LOGS: AdminAuditLogItem[] = [
  {
    id: 'audit-1',
    operatorEmail: 'operator@tamago.farm',
    actionType: 'tenant.provision',
    targetId: 'tenant-sunrise',
    summary: 'Provisioned Sunrise Egg Farm (premium, PHP)',
    details: null,
    createdAt: '2026-11-30T14:00:00.000Z',
  },
  {
    id: 'audit-2',
    operatorEmail: 'operator@tamago.farm',
    actionType: 'migration.run_single',
    targetId: 'tenant-sunrise',
    summary: 'Applied schema migration 0014_orders_closed_short',
    details: null,
    createdAt: '2026-11-30T14:12:00.000Z',
  },
  {
    id: 'audit-3',
    operatorEmail: 'operator@tamago.farm',
    actionType: 'invite.create',
    targetId: 'inv-1',
    summary: 'Issued cloud invite code TMG-SUNR-4821 for newfarm@example.com',
    details: null,
    createdAt: '2026-11-28T09:00:00.000Z',
  },
]

type StorybookApiOverride = (
  method: string,
  path: string,
  query: Record<string, unknown>,
  body: unknown,
) => unknown | Promise<unknown>

interface StorybookRuntime {
  installed: boolean
  apiOverride: StorybookApiOverride | null
  failedMutations: FailedOutboxMutation[]
  localDataSummary: LocalDataSummary
  opfsRetryResult: boolean
  exportError: string | null
  lastDownloadedFilename: string | null
  adminMetrics: AdminMetricsResponse
  adminTenants: AdminTenantItem[]
  adminTenantDetails: Record<string, AdminTenantDetail>
  adminInviteCodes: AdminInviteCodeItem[]
  adminUsers: AdminUserItem[]
  adminMigrations: AdminMigrationsResponse
  adminSyncTelemetry: AdminSyncTelemetryItem[]
  adminAuditLogs: AdminAuditLogItem[]
  adminChangeLog: AdminChangeLogItem[]
  adminSyncIssues: AdminSyncIssueItem[]
  productionDays: ProductionDay[]
  orders: Order[]
  sales: Sale[]
  nextSeq: number
}

const runtime: StorybookRuntime = {
  installed: false,
  apiOverride: null,
  failedMutations: [],
  localDataSummary: structuredClone(STORY_LOCAL_SUMMARY),
  opfsRetryResult: false,
  exportError: null,
  lastDownloadedFilename: null,
  adminMetrics: structuredClone(STORY_ADMIN_METRICS),
  adminTenants: structuredClone(STORY_ADMIN_TENANTS),
  adminTenantDetails: structuredClone(STORY_ADMIN_TENANT_DETAILS),
  adminInviteCodes: structuredClone(STORY_ADMIN_INVITE_CODES),
  adminUsers: structuredClone(STORY_ADMIN_USERS),
  adminMigrations: structuredClone(STORY_ADMIN_MIGRATIONS),
  adminSyncTelemetry: structuredClone(STORY_ADMIN_SYNC_TELEMETRY),
  adminAuditLogs: structuredClone(STORY_ADMIN_AUDIT_LOGS),
  adminChangeLog: structuredClone(STORY_ADMIN_CHANGELOG),
  adminSyncIssues: structuredClone(STORY_ADMIN_SYNC_ISSUES),
  productionDays: structuredClone(STORY_PRODUCTION_DAYS),
  orders: structuredClone(STORY_ORDERS),
  sales: structuredClone(STORY_SALES),
  nextSeq: 300,
}

function resetRuntimeFixtures() {
  runtime.apiOverride = null
  runtime.failedMutations = []
  runtime.localDataSummary = structuredClone(STORY_LOCAL_SUMMARY)
  runtime.opfsRetryResult = false
  runtime.exportError = null
  runtime.lastDownloadedFilename = null
  runtime.adminMetrics = structuredClone(STORY_ADMIN_METRICS)
  runtime.adminTenants = structuredClone(STORY_ADMIN_TENANTS)
  runtime.adminTenantDetails = structuredClone(STORY_ADMIN_TENANT_DETAILS)
  runtime.adminInviteCodes = structuredClone(STORY_ADMIN_INVITE_CODES)
  runtime.adminUsers = structuredClone(STORY_ADMIN_USERS)
  runtime.adminMigrations = structuredClone(STORY_ADMIN_MIGRATIONS)
  runtime.adminSyncTelemetry = structuredClone(STORY_ADMIN_SYNC_TELEMETRY)
  runtime.adminAuditLogs = structuredClone(STORY_ADMIN_AUDIT_LOGS)
  runtime.adminChangeLog = structuredClone(STORY_ADMIN_CHANGELOG)
  runtime.adminSyncIssues = structuredClone(STORY_ADMIN_SYNC_ISSUES)
  runtime.productionDays = structuredClone(STORY_PRODUCTION_DAYS)
  runtime.orders = structuredClone(STORY_ORDERS)
  runtime.sales = structuredClone(STORY_SALES)
  runtime.nextSeq = 300
}

function parseRequest(request: unknown, opts?: Record<string, unknown>) {
  const raw = typeof request === 'string'
    ? request
    : request instanceof URL
      ? request.href
      : (typeof Request !== 'undefined' && request instanceof Request)
          ? request.url
          : String(request ?? '')
  const url = new URL(raw, 'http://localhost')
  const query: Record<string, unknown> = {}
  url.searchParams.forEach((value, key) => {
    const existing = query[key]
    if (existing === undefined) query[key] = value
    else if (Array.isArray(existing)) existing.push(value)
    else query[key] = [existing, value]
  })
  if (opts?.query && typeof opts.query === 'object') {
    Object.assign(query, opts.query as Record<string, unknown>)
  }
  const method = String(opts?.method ?? 'GET').toUpperCase()
  return {
    method,
    path: url.pathname,
    query,
    body: opts?.body,
  }
}

let runtimeMeSnapshot: MeResponse | null = null

function cloneMe(me: MeResponse | null | undefined): MeResponse {
  if (!me) return structuredClone(STORY_ME)
  return JSON.parse(JSON.stringify(me)) as MeResponse
}

function currentMeSnapshot(): MeResponse {
  try {
    const me = useState<MeResponse | null>('me', () => cloneMe(runtimeMeSnapshot))
    return cloneMe(me.value ?? runtimeMeSnapshot)
  }
  catch {
    return cloneMe(runtimeMeSnapshot)
  }
}

function currentSizes(): FarmSize[] {
  return currentMeSnapshot().farm?.sizes ?? structuredClone(STORY_SIZES)
}

function updateMeSizes(sizes: FarmSize[]) {
  if (runtimeMeSnapshot?.farm) {
    runtimeMeSnapshot = {
      ...runtimeMeSnapshot,
      farm: {
        ...runtimeMeSnapshot.farm,
        sizes: JSON.parse(JSON.stringify(sizes)) as FarmSize[],
      },
    }
  }
  try {
    const me = useState<MeResponse | null>('me', () => cloneMe(runtimeMeSnapshot))
    if (me.value?.farm) {
      me.value = {
        ...me.value,
        farm: {
          ...me.value.farm,
          sizes: JSON.parse(JSON.stringify(sizes)) as FarmSize[],
        },
      }
      runtimeMeSnapshot = cloneMe(me.value)
    }
  }
  catch {
    // ignore outside Nuxt context
  }
}

function currentClients(): Client[] {
  try {
    const clientsState = useState<{ clients: Client[] } | null>('clients:state', () => null)
    return clientsState.value?.clients ? structuredClone(clientsState.value.clients) : structuredClone(STORY_CLIENTS)
  }
  catch {
    return structuredClone(STORY_CLIENTS)
  }
}

function updateClientsState(clients: Client[]) {
  try {
    const clientsState = useState<{
      farmId: string
      status: string
      loaded: boolean
      clients: Client[]
      failures: number
    } | null>('clients:state', () => null)
    if (clientsState.value) {
      clientsState.value = {
        ...clientsState.value,
        clients: structuredClone(clients),
      }
    }
  }
  catch {
    // ignore outside Nuxt context
  }
}

function currentOnHandMap(): Record<string, { status: 'loading' | 'ready' | 'error', eggs: number | null }> {
  try {
    const onHand = useState<{ bySize: Record<string, { status: 'loading' | 'ready' | 'error', eggs: number | null }> } | null>('on-hand:state', () => null)
    return onHand.value?.bySize ?? {}
  }
  catch {
    return {}
  }
}

function toOrderDetail(order: Order): OrderDetail {
  return {
    ...structuredClone(order),
    deliveries: structuredClone(STORY_ORDER_DELIVERIES[order.id] ?? []),
  }
}

export async function storybookFetch(request: unknown, opts?: Record<string, unknown>): Promise<unknown> {
  const { method, path, query, body } = parseRequest(request, opts)

  if (runtime.apiOverride) {
    const overridden = await runtime.apiOverride(method, path, query, body)
    if (overridden !== undefined) return overridden
  }

  // ---- Core Farm & Sizes ----
  if (path === '/api/me' && method === 'GET') {
    return currentMeSnapshot()
  }

  if (path === '/api/sizes' && method === 'GET') {
    const reply: SizesResponse = { sizes: currentSizes() }
    return reply
  }

  if (path === '/api/sizes' && method === 'POST') {
    const payload = (body ?? {}) as { name?: string, defaultPrice?: number | null }
    const sizes = currentSizes()
    const created: FarmSize = {
      id: `size-${++runtime.nextSeq}`,
      name: String(payload.name ?? 'Custom').trim() || 'Custom',
      sortOrder: sizes.filter(s => s.active).length,
      colorSlot: sizes.length,
      active: true,
      defaultPrice: payload.defaultPrice ?? null,
    }
    const next = [...sizes, created]
    updateMeSizes(next)
    const reply: SizeChangeResponse = { sizes: next, changedId: created.id }
    return reply
  }

  if (path === '/api/sizes/order' && method === 'PUT') {
    const payload = (body ?? {}) as { sizeId?: string, order?: string[] }
    const sizes = currentSizes()
    const order = payload.order ?? []
    const activeById = new Map(sizes.filter(s => s.active).map(s => [s.id, s]))
    const reordered = order.map((id, idx) => {
      const found = activeById.get(id)
      return found ? { ...found, sortOrder: idx } : null
    }).filter((s): s is FarmSize => s !== null)
    const archived = sizes.filter(s => !s.active).map((s, idx) => ({ ...s, sortOrder: reordered.length + idx }))
    const next = [...reordered, ...archived]
    updateMeSizes(next)
    return { sizes: next, changedId: payload.sizeId ?? reordered[0]?.id ?? '' } satisfies SizeChangeResponse
  }

  const sizeActionMatch = path.match(/^\/api\/sizes\/([^/]+)(?:\/(archive|restore))?$/)
  if (sizeActionMatch) {
    const sizeId = decodeURIComponent(sizeActionMatch[1] ?? '')
    const action = sizeActionMatch[2]
    const sizes = currentSizes()
    const idx = sizes.findIndex(s => s.id === sizeId)
    if (idx === -1) {
      throw createLocalFetchError({ statusCode: 404, code: 'not_found', message: 'Size not found' }, path, method)
    }
    if (!action && method === 'PATCH') {
      const payload = (body ?? {}) as { name?: string, defaultPrice?: number | null }
      sizes[idx] = {
        ...sizes[idx]!,
        name: payload.name !== undefined ? payload.name : sizes[idx]!.name,
        defaultPrice: payload.defaultPrice !== undefined ? payload.defaultPrice : sizes[idx]!.defaultPrice,
      }
      updateMeSizes(sizes)
      return { sizes, changedId: sizeId } satisfies SizeChangeResponse
    }
    if (action === 'archive' && method === 'POST') {
      const activeCount = sizes.filter(s => s.active).length
      if (activeCount <= 1) {
        throw createLocalFetchError({ statusCode: 409, code: 'conflict', reason: 'last_active_size' }, path, method)
      }
      sizes[idx] = { ...sizes[idx]!, active: false }
      const next = [...sizes.filter(s => s.active), ...sizes.filter(s => !s.active)].map((s, i) => ({ ...s, sortOrder: i }))
      updateMeSizes(next)
      return { sizes: next, changedId: sizeId } satisfies SizeChangeResponse
    }
    if (action === 'restore' && method === 'POST') {
      sizes[idx] = { ...sizes[idx]!, active: true }
      const next = [...sizes.filter(s => s.active), ...sizes.filter(s => !s.active)].map((s, i) => ({ ...s, sortOrder: i }))
      updateMeSizes(next)
      return { sizes: next, changedId: sizeId } satisfies SizeChangeResponse
    }
  }

  // ---- Clients ----
  if (path === '/api/clients' && method === 'GET') {
    return { clients: currentClients() }
  }

  if (path === '/api/clients' && method === 'POST') {
    const payload = (body ?? {}) as { name?: string, phone?: string | null, defaultPrice?: number | null }
    const clients = currentClients()
    const created: Client = {
      id: `client-${++runtime.nextSeq}`,
      name: String(payload.name ?? 'Client').trim(),
      phone: payload.phone ?? null,
      defaultPrice: payload.defaultPrice ?? null,
      active: true,
      version: 1,
    }
    const next = [...clients, created]
    updateClientsState(next)
    return { client: created, replayed: false } satisfies AddClientResponse
  }

  const clientMatch = path.match(/^\/api\/clients\/([^/]+)(?:\/(archive|restore))?$/)
  if (clientMatch) {
    const clientId = decodeURIComponent(clientMatch[1] ?? '')
    const action = clientMatch[2]
    const clients = currentClients()
    const idx = clients.findIndex(c => c.id === clientId)
    if (idx === -1) {
      throw createLocalFetchError({ statusCode: 404, code: 'not_found', message: 'Client not found' }, path, method)
    }
    const existing = clients[idx]!
    if (!action && method === 'PUT') {
      const payload = (body ?? {}) as { name: string, phone: string | null, defaultPrice: number | null }
      const updated: Client = {
        ...existing,
        name: payload.name,
        phone: payload.phone,
        defaultPrice: payload.defaultPrice,
        version: existing.version + 1,
      }
      clients[idx] = updated
      updateClientsState(clients)
      return { client: updated, changed: true }
    }
    if ((action === 'archive' || action === 'restore') && method === 'POST') {
      const updated: Client = {
        ...existing,
        active: action === 'restore',
        version: existing.version + 1,
      }
      clients[idx] = updated
      updateClientsState(clients)
      return { client: updated, changed: true }
    }
  }

  // ---- On-Hand ----
  if (path === '/api/sales/on-hand' && method === 'GET') {
    const onHandMap = currentOnHandMap()
    const rawIds = query.sizeId
    const requestedIds = Array.isArray(rawIds)
      ? rawIds.map(String)
      : rawIds
        ? [String(rawIds)]
        : currentSizes().filter(s => s.active).map(s => s.id)
    if (requestedIds.some(id => onHandMap[id]?.status === 'error')) {
      throw createLocalFetchError({ statusCode: 500, code: 'internal', message: 'Stock unavailable' }, path, method)
    }
    return {
      onHand: requestedIds.map(sizeId => ({
        sizeId,
        eggs: onHandMap[sizeId]?.eggs ?? 0,
      })),
    }
  }

  // ---- Production ----
  if (path === '/api/production/days' && method === 'GET') {
    const from = typeof query.from === 'string' ? query.from : null
    const to = typeof query.to === 'string' ? query.to : null
    const days = runtime.productionDays.filter((d) => {
      if (from && d.date < from) return false
      if (to && d.date > to) return false
      return true
    })
    return { hasAny: runtime.productionDays.length > 0, days: structuredClone(days) } satisfies ProductionDaysResponse
  }

  const prodDayMatch = path.match(/^\/api\/production\/days\/([^/]+)$/)
  if (prodDayMatch) {
    const date = decodeURIComponent(prodDayMatch[1] ?? '')
    if (method === 'GET') {
      const found = runtime.productionDays.find(d => d.date === date) ?? null
      return { day: structuredClone(found) } satisfies ProductionDayResponse
    }
    if (method === 'PUT') {
      const payload = (body ?? {}) as { good?: { sizeId: string, eggs: number }[], rejects?: number }
      const good = (payload.good ?? []).filter(g => g.eggs > 0)
      const goodTotal = good.reduce((sum, g) => sum + g.eggs, 0)
      const day: ProductionDay = { date, good, goodTotal, rejects: payload.rejects ?? 0 }
      const idx = runtime.productionDays.findIndex(d => d.date === date)
      if (idx >= 0) runtime.productionDays[idx] = day
      else runtime.productionDays.unshift(day)
      return { day: structuredClone(day) }
    }
    if (method === 'DELETE') {
      const idx = runtime.productionDays.findIndex(d => d.date === date)
      const removed = idx >= 0
        ? runtime.productionDays.splice(idx, 1)[0]!
        : { date, good: [], goodTotal: 0, rejects: 0 }
      return { removed: structuredClone(removed) }
    }
  }

  if (path === '/api/production/entries' && method === 'POST') {
    const payload = (body ?? {}) as { date: string, good?: { sizeId: string, eggs: number }[], rejects?: number }
    const existing = runtime.productionDays.find(d => d.date === payload.date)
    const merged = new Map<string, number>()
    for (const g of existing?.good ?? []) merged.set(g.sizeId, g.eggs)
    for (const g of payload.good ?? []) merged.set(g.sizeId, (merged.get(g.sizeId) ?? 0) + g.eggs)
    const good = [...merged.entries()].filter(([, eggs]) => eggs > 0).map(([sizeId, eggs]) => ({ sizeId, eggs }))
    const day: ProductionDay = {
      date: payload.date,
      good,
      goodTotal: good.reduce((sum, g) => sum + g.eggs, 0),
      rejects: (existing?.rejects ?? 0) + (payload.rejects ?? 0),
    }
    if (existing) {
      const idx = runtime.productionDays.indexOf(existing)
      runtime.productionDays[idx] = day
    }
    else {
      runtime.productionDays.unshift(day)
    }
    return { day: structuredClone(day), hadProductionBefore: Boolean(existing), replayed: false }
  }

  // ---- Orders ----
  if (path === '/api/orders' && method === 'GET') {
    const reply: OrdersListResponse = {
      hasAny: runtime.orders.length > 0,
      total: runtime.orders.length,
      orders: structuredClone(runtime.orders),
    }
    return reply
  }

  if (path === '/api/orders' && method === 'POST') {
    const payload = (body ?? {}) as CreateOrderRequest
    const eggsPerTray = currentMeSnapshot().farm?.eggsPerTray ?? 30
    const lines = payload.lines.map(l => ({
      sizeId: l.sizeId,
      orderedEggs: l.eggs,
      deliveredEggs: 0,
      remainingEggs: l.eggs,
      droppedEggs: 0,
      pricePerTray: l.pricePerTray,
      lineTotal: computeLineTotal(l.pricePerTray, l.eggs, eggsPerTray),
    }))
    const created: Order = {
      id: `order-${++runtime.nextSeq}`,
      orderNumber: runtime.nextSeq,
      clientId: payload.clientId,
      orderDate: payload.orderDate,
      wantedBy: payload.wantedBy ?? null,
      status: 'requested',
      closedShortAt: null,
      cancelledAt: null,
      convertedFromSaleNumber: null,
      lines,
      orderTotal: lines.reduce((sum, l) => sum + l.lineTotal, 0),
      deliveryCount: 0,
      voidedDeliveryCount: 0,
      version: 1,
    }
    runtime.orders.unshift(created)
    return { order: toOrderDetail(created), replayed: false } satisfies CreateOrderResponse
  }

  const orderMatch = path.match(/^\/api\/orders\/([^/]+)(?:\/(status|cancel|close|deliver))?$/)
  if (orderMatch) {
    const orderId = decodeURIComponent(orderMatch[1] ?? '')
    const action = orderMatch[2]
    const idx = runtime.orders.findIndex(o => o.id === orderId)
    if (idx === -1) {
      throw createLocalFetchError({ statusCode: 404, code: 'not_found', message: 'Order not found' }, path, method)
    }
    const existing = runtime.orders[idx]!
    if (!action && method === 'GET') {
      return { order: toOrderDetail(existing) } satisfies OrderResponse
    }
    if (!action && method === 'PUT') {
      const payload = (body ?? {}) as UpdateOrderRequest
      const eggsPerTray = currentMeSnapshot().farm?.eggsPerTray ?? 30
      const lines = payload.lines.map((l) => {
        const prev = existing.lines.find(pl => pl.sizeId === l.sizeId)
        const deliveredEggs = prev?.deliveredEggs ?? 0
        return {
          sizeId: l.sizeId,
          orderedEggs: l.eggs,
          deliveredEggs,
          remainingEggs: Math.max(0, l.eggs - deliveredEggs),
          droppedEggs: prev?.droppedEggs ?? 0,
          pricePerTray: l.pricePerTray,
          lineTotal: computeLineTotal(l.pricePerTray, l.eggs, eggsPerTray),
        }
      })
      const updated: Order = {
        ...existing,
        clientId: payload.clientId,
        orderDate: payload.orderDate,
        wantedBy: payload.wantedBy ?? null,
        lines,
        orderTotal: lines.reduce((sum, l) => sum + l.lineTotal, 0),
        version: existing.version + 1,
      }
      runtime.orders[idx] = updated
      return { order: toOrderDetail(updated), changed: true } satisfies OrderChangeResponse
    }
    if (action === 'status' && method === 'POST') {
      const payload = (body ?? {}) as { status: OrderManualStatus }
      const updated: Order = { ...existing, status: payload.status, version: existing.version + 1 }
      runtime.orders[idx] = updated
      return { order: toOrderDetail(updated), changed: true } satisfies OrderChangeResponse
    }
    if (action === 'cancel' && method === 'POST') {
      const updated: Order = { ...existing, status: 'cancelled', cancelledAt: '2026-12-01', version: existing.version + 1 }
      runtime.orders[idx] = updated
      return { order: toOrderDetail(updated), changed: true } satisfies OrderChangeResponse
    }
    if (action === 'close' && method === 'POST') {
      const _payload = (body ?? {}) as CloseOrderRequest
      const updated: Order = {
        ...existing,
        status: 'fulfilled',
        closedShortAt: '2026-12-01',
        lines: existing.lines.map(l => ({ ...l, droppedEggs: l.remainingEggs, remainingEggs: 0 })),
        version: existing.version + 1,
      }
      runtime.orders[idx] = updated
      return { order: toOrderDetail(updated), changed: true } satisfies OrderChangeResponse
    }
    if (action === 'deliver' && method === 'POST') {
      const payload = (body ?? {}) as DeliverOrderRequest
      const eggsPerTray = currentMeSnapshot().farm?.eggsPerTray ?? 30
      const deliveredBySize = new Map(payload.lines.map(l => [l.sizeId, l.eggs]))
      const saleLines = payload.lines.map((l) => {
        const orderLine = existing.lines.find(ol => ol.sizeId === l.sizeId)
        const pricePerTray = orderLine?.pricePerTray ?? 240
        return {
          sizeId: l.sizeId,
          eggs: l.eggs,
          pricePerTray,
          lineTotal: computeLineTotal(pricePerTray, l.eggs, eggsPerTray),
        }
      })
      const nextLines = existing.lines.map((l) => {
        const added = deliveredBySize.get(l.sizeId) ?? 0
        const deliveredEggs = l.deliveredEggs + added
        return {
          ...l,
          deliveredEggs,
          remainingEggs: Math.max(0, l.orderedEggs - deliveredEggs),
        }
      })
      const allFulfilled = nextLines.every(l => l.remainingEggs === 0)
      const updated: Order = {
        ...existing,
        status: allFulfilled ? 'fulfilled' : 'partially_fulfilled',
        lines: nextLines,
        deliveryCount: existing.deliveryCount + 1,
        version: existing.version + 1,
      }
      runtime.orders[idx] = updated
      const sale: Sale = {
        id: `sale-${++runtime.nextSeq}`,
        saleNumber: runtime.nextSeq,
        type: 'delivery',
        clientId: existing.clientId,
        saleDate: payload.deliveredDate,
        orderId: existing.id,
        orderNumber: existing.orderNumber,
        lines: saleLines,
        saleTotal: saleLines.reduce((sum, l) => sum + l.lineTotal, 0),
        version: 1,
        voidedAt: null,
      }
      runtime.sales.unshift(sale)
      return { order: toOrderDetail(updated), sale, replayed: false } satisfies DeliverOrderResponse
    }
  }

  // ---- Sales ----
  if (path === '/api/sales' && method === 'GET') {
    const reply: SalesListResponse = {
      hasAny: runtime.sales.length > 0,
      total: runtime.sales.length,
      sales: structuredClone(runtime.sales),
    }
    return reply
  }

  if (path === '/api/sales' && method === 'POST') {
    const payload = (body ?? {}) as CreateSaleRequest
    const eggsPerTray = currentMeSnapshot().farm?.eggsPerTray ?? 30
    const lines = payload.lines.map(l => ({
      sizeId: l.sizeId,
      eggs: l.eggs,
      pricePerTray: l.pricePerTray,
      lineTotal: computeLineTotal(l.pricePerTray, l.eggs, eggsPerTray),
    }))
    const created: Sale = {
      id: `sale-${++runtime.nextSeq}`,
      saleNumber: runtime.nextSeq,
      type: payload.type,
      clientId: payload.clientId ?? null,
      saleDate: payload.saleDate,
      orderId: null,
      orderNumber: null,
      lines,
      saleTotal: lines.reduce((sum, l) => sum + l.lineTotal, 0),
      version: 1,
      voidedAt: null,
    }
    runtime.sales.unshift(created)
    return { sale: structuredClone(created), replayed: false } satisfies CreateSaleResponse
  }

  const saleMatch = path.match(/^\/api\/sales\/([^/]+)(?:\/(void))?$/)
  if (saleMatch) {
    const saleId = decodeURIComponent(saleMatch[1] ?? '')
    const action = saleMatch[2]
    const idx = runtime.sales.findIndex(s => s.id === saleId)
    if (idx === -1) {
      throw createLocalFetchError({ statusCode: 404, code: 'not_found', message: 'Sale not found' }, path, method)
    }
    const existing = runtime.sales[idx]!
    if (!action && method === 'GET') {
      return { sale: structuredClone(existing) } satisfies SaleResponse
    }
    if (!action && method === 'PUT') {
      const payload = (body ?? {}) as UpdateSaleRequest
      const eggsPerTray = currentMeSnapshot().farm?.eggsPerTray ?? 30
      const lines = payload.lines.map(l => ({
        sizeId: l.sizeId,
        eggs: l.eggs,
        pricePerTray: l.pricePerTray,
        lineTotal: computeLineTotal(l.pricePerTray, l.eggs, eggsPerTray),
      }))
      const updated: Sale = {
        ...existing,
        type: payload.type,
        clientId: payload.clientId ?? null,
        saleDate: payload.saleDate,
        lines,
        saleTotal: lines.reduce((sum, l) => sum + l.lineTotal, 0),
        version: existing.version + 1,
      }
      runtime.sales[idx] = updated
      return { sale: structuredClone(updated), changed: true } satisfies SaleChangeResponse
    }
    if (action === 'void' && method === 'POST') {
      const updatedSale: Sale = { ...existing, voidedAt: '2026-12-01', version: existing.version + 1 }
      runtime.sales[idx] = updatedSale
      let linkedOrder: OrderDetail | null = null
      if (existing.orderId) {
        const foundOrder = runtime.orders.find(o => o.id === existing.orderId)
        if (foundOrder) {
          const detail = toOrderDetail(foundOrder)
          const after = orderAfterVoid(detail, existing.id)
          linkedOrder = {
            ...detail,
            status: after.status,
            deliveryCount: Math.max(0, detail.deliveryCount - 1),
            voidedDeliveryCount: detail.voidedDeliveryCount + 1,
          }
        }
      }
      return { sale: structuredClone(updatedSale), changed: true, order: linkedOrder } satisfies VoidSaleResponse
    }
  }

  // ---- Account & Sync ----
  if (path === '/api/account/verify-invite' && method === 'POST') {
    const payload = (body ?? {}) as { inviteCode?: string }
    const valid = Boolean(payload.inviteCode && payload.inviteCode.trim().toUpperCase().startsWith('TMG-'))
    return { valid }
  }

  if (path === '/api/account/upgrade' && method === 'POST') {
    return { success: true }
  }

  if (path === '/api/sync/snapshot' && method === 'GET') {
    return { snapshot: null, latestVersion: 1 }
  }

  if (path === '/api/sync/snapshot' && method === 'POST') {
    return { success: true, baseVersion: 1 }
  }

  if (path === '/api/__session') {
    return { ok: true }
  }

  // ---- Admin Control Plane ----
  if (path === '/api/admin/metrics' && method === 'GET') {
    return structuredClone(runtime.adminMetrics)
  }

  if (path === '/api/admin/tenants/options' && method === 'GET') {
    const options = runtime.adminTenants
      .map(t => ({ id: t.id, name: t.name }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    return { options }
  }

  if (path === '/api/admin/tenants' && method === 'GET') {
    const page = Math.max(1, Number(query.page ?? 1) || 1)
    const limit = Math.max(1, Number(query.limit ?? 20) || 20)
    const search = String(query.search ?? '').trim().toLowerCase()
    const tier = String(query.tier ?? 'all')
    const filtered = runtime.adminTenants.filter((t) => {
      if (tier !== 'all' && t.tier !== tier) return false
      if (search && !t.name.toLowerCase().includes(search) && !t.id.toLowerCase().includes(search)) return false
      return true
    })
    const start = (page - 1) * limit
    return {
      tenants: structuredClone(filtered.slice(start, start + limit)),
      total: filtered.length,
      page,
      limit,
    }
  }

  if (path === '/api/admin/tenants/provision' && method === 'POST') {
    const payload = (body ?? {}) as { farmName: string, ownerEmail: string, tier?: 'free' | 'premium', eggsPerTray?: number, currency?: string, initialPassword?: string }
    const id = `tenant-${++runtime.nextSeq}`
    const created: AdminTenantItem = {
      id,
      name: payload.farmName,
      tier: payload.tier ?? 'premium',
      eggsPerTray: payload.eggsPerTray ?? 30,
      currency: payload.currency ?? 'PHP',
      dbUrl: `libsql://${id}.turso.io`,
      dbType: 'turso',
      hasToken: true,
      memberCount: 1,
      tursoStatus: 'active',
      region: 'sin',
      bytesUsed: 0,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    }
    runtime.adminTenants.unshift(created)
    return {
      tenant: {
        id: created.id,
        name: created.name,
        tier: created.tier,
        eggsPerTray: created.eggsPerTray,
        currency: created.currency,
        dbUrl: created.dbUrl,
      },
      owner: {
        userId: `uid-${runtime.nextSeq}`,
        email: payload.ownerEmail,
        generatedPassword: payload.initialPassword ? undefined : 'Tmg-Temp-9421!',
      },
    }
  }

  const adminTenantTestMatch = path.match(/^\/api\/admin\/tenants\/([^/]+)\/test-connection$/)
  if (adminTenantTestMatch && method === 'POST') {
    return { connected: true, latencyMs: 38 }
  }

  const adminTenantMatch = path.match(/^\/api\/admin\/tenants\/([^/]+)$/)
  if (adminTenantMatch) {
    const id = decodeURIComponent(adminTenantMatch[1] ?? '')
    const foundItem = runtime.adminTenants.find(t => t.id === id) ?? runtime.adminTenants[0]!
    if (method === 'GET') {
      const detail = runtime.adminTenantDetails[id] ?? {
        tenant: {
          id: foundItem.id,
          name: foundItem.name,
          tier: foundItem.tier,
          eggsPerTray: foundItem.eggsPerTray,
          currency: foundItem.currency,
          dbUrl: foundItem.dbUrl,
          hasToken: foundItem.hasToken,
          createdAt: foundItem.createdAt,
          updatedAt: foundItem.updatedAt,
        },
        members: [],
      }
      return structuredClone(detail)
    }
    if (method === 'PATCH') {
      const payload = (body ?? {}) as Partial<AdminTenantItem>
      Object.assign(foundItem, payload)
      if (runtime.adminTenantDetails[id]) {
        Object.assign(runtime.adminTenantDetails[id]!.tenant, payload)
      }
      return { success: true }
    }
  }

  if (path === '/api/admin/invite-codes' && method === 'GET') {
    const page = Math.max(1, Number(query.page ?? 1) || 1)
    const limit = Math.max(1, Number(query.limit ?? 10) || 10)
    const status = String(query.status ?? 'all')
    const filtered = status === 'all'
      ? runtime.adminInviteCodes
      : runtime.adminInviteCodes.filter(c => c.status === status)
    const start = (page - 1) * limit
    return {
      inviteCodes: structuredClone(filtered.slice(start, start + limit)),
      total: filtered.length,
      page,
      limit,
    }
  }

  if (path === '/api/admin/invite-codes' && method === 'POST') {
    const payload = (body ?? {}) as { email?: string, note?: string, expiresInDays?: number }
    const item: AdminInviteCodeItem = {
      id: `inv-${++runtime.nextSeq}`,
      code: `TMG-NEW-${runtime.nextSeq}`,
      email: payload.email ?? null,
      note: payload.note ?? null,
      status: 'active',
      redeemedByTenantId: null,
      redeemedByTenantName: null,
      redeemedAt: null,
      expiresAt: '2026-12-31T00:00:00.000Z',
      createdByEmail: 'operator@tamago.farm',
      createdAt: '2026-12-01T10:00:00.000Z',
    }
    runtime.adminInviteCodes.unshift(item)
    return { inviteCode: structuredClone(item) }
  }

  const adminInviteMatch = path.match(/^\/api\/admin\/invite-codes\/([^/]+)$/)
  if (adminInviteMatch && method === 'DELETE') {
    const id = decodeURIComponent(adminInviteMatch[1] ?? '')
    runtime.adminInviteCodes = runtime.adminInviteCodes.map(c => (c.id === id ? { ...c, status: 'revoked' } : c))
    return { success: true }
  }

  if (path === '/api/admin/users' && method === 'GET') {
    const search = String(query.search ?? '').trim().toLowerCase()
    const filtered = runtime.adminUsers.filter((u) => {
      if (!search) return true
      return u.email.toLowerCase().includes(search)
        || u.uid.toLowerCase().includes(search)
        || (u.farmName?.toLowerCase().includes(search) ?? false)
    })
    return { users: structuredClone(filtered), total: filtered.length }
  }

  const adminUserActionMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/(assign|reassign|unlink|reset-password)$/)
  if (adminUserActionMatch && method === 'POST') {
    const uid = decodeURIComponent(adminUserActionMatch[1] ?? '')
    const action = adminUserActionMatch[2]
    const payload = (body ?? {}) as { tenantId?: string, newTenantId?: string }
    const user = runtime.adminUsers.find(u => u.uid === uid)
    if (action === 'assign' && user && payload.tenantId) {
      const t = runtime.adminTenants.find(x => x.id === payload.tenantId)
      user.tenantId = payload.tenantId
      user.farmName = t?.name ?? 'Assigned Farm'
      return { success: true }
    }
    if (action === 'reassign' && user && payload.newTenantId) {
      const t = runtime.adminTenants.find(x => x.id === payload.newTenantId)
      user.tenantId = payload.newTenantId
      user.farmName = t?.name ?? 'Assigned Farm'
      return { success: true, sessionsRevoked: true }
    }
    if (action === 'unlink' && user) {
      user.tenantId = null
      user.farmName = null
      return { success: true, wasSoleMember: false }
    }
    if (action === 'reset-password') {
      return { success: true, emailSent: true }
    }
  }

  if (path === '/api/admin/migrations' && method === 'GET') {
    return structuredClone(runtime.adminMigrations)
  }

  if (path === '/api/admin/migrations/run-all' && method === 'POST') {
    const results = runtime.adminMigrations.tenants
      .filter(t => t.status !== 'up_to_date')
      .map(t => ({
        tenantId: t.tenantId,
        farmName: t.farmName,
        success: true,
        version: runtime.adminMigrations.systemVersion,
      }))
    runtime.adminMigrations = {
      ...runtime.adminMigrations,
      fleetSummary: {
        total: runtime.adminMigrations.tenants.length,
        upToDate: runtime.adminMigrations.tenants.length,
        pending: 0,
        error: 0,
      },
      tenants: runtime.adminMigrations.tenants.map(t => ({
        ...t,
        currentVersion: runtime.adminMigrations.systemVersion,
        status: 'up_to_date',
        lastError: undefined,
      })),
    }
    return {
      totalMigrated: results.length,
      successful: results.length,
      failed: 0,
      results,
    }
  }

  if (path === '/api/admin/migrations/run-single' && method === 'POST') {
    const payload = (body ?? {}) as { tenantId?: string }
    const targetId = payload.tenantId ?? ''
    runtime.adminMigrations.tenants = runtime.adminMigrations.tenants.map(t => (
      t.tenantId === targetId
        ? { ...t, currentVersion: runtime.adminMigrations.systemVersion, status: 'up_to_date', lastError: undefined }
        : t
    ))
    return { success: true, tenantId: targetId, version: runtime.adminMigrations.systemVersion }
  }

  if (path === '/api/admin/sync/telemetry' && method === 'GET') {
    const page = Math.max(1, Number(query.page ?? 1) || 1)
    const limit = Math.max(1, Number(query.limit ?? 20) || 20)
    const start = (page - 1) * limit
    return {
      telemetry: structuredClone(runtime.adminSyncTelemetry.slice(start, start + limit)),
      total: runtime.adminSyncTelemetry.length,
      page,
      limit,
    }
  }

  const adminSyncMatch = path.match(/^\/api\/admin\/sync\/tenants\/([^/]+)\/(change-log|issues|snapshot)$/)
  if (adminSyncMatch) {
    const kind = adminSyncMatch[2]
    if (kind === 'change-log' && method === 'GET') {
      const page = Math.max(1, Number(query.page ?? 1) || 1)
      const limit = Math.max(1, Number(query.limit ?? 50) || 50)
      const entityType = String(query.entityType ?? 'all')
      const deviceId = String(query.deviceId ?? 'all')
      const changes = runtime.adminChangeLog.filter((c) => {
        if (entityType !== 'all' && c.entityType !== entityType) return false
        if (deviceId !== 'all' && c.deviceId !== deviceId) return false
        return true
      })
      const start = (page - 1) * limit
      return {
        changes: structuredClone(changes.slice(start, start + limit)),
        total: changes.length,
        page,
        limit,
      }
    }
    if (kind === 'issues' && method === 'GET') {
      const page = Math.max(1, Number(query.page ?? 1) || 1)
      const limit = Math.max(1, Number(query.limit ?? 20) || 20)
      const start = (page - 1) * limit
      return {
        issues: structuredClone(runtime.adminSyncIssues.slice(start, start + limit)),
        total: runtime.adminSyncIssues.length,
        page,
        limit,
      }
    }
    if (kind === 'snapshot' && method === 'POST') {
      return { success: true, baseVersion: 149, appliedAt: '2026-12-01T10:00:00.000Z' }
    }
  }

  if (path === '/api/admin/audit-logs' && method === 'GET') {
    const page = Math.max(1, Number(query.page ?? 1) || 1)
    const limit = Math.max(1, Number(query.limit ?? 50) || 50)
    const q = String(query.query ?? '').trim().toLowerCase()
    const logs = runtime.adminAuditLogs.filter((l) => {
      if (!q) return true
      return l.operatorEmail.toLowerCase().includes(q)
        || l.actionType.toLowerCase().includes(q)
        || l.targetId.toLowerCase().includes(q)
        || l.summary.toLowerCase().includes(q)
    })
    const start = (page - 1) * limit
    return {
      logs: structuredClone(logs.slice(start, start + limit)),
      total: logs.length,
      page,
      limit,
    }
  }

  throw new Error(`Unhandled Storybook mock endpoint: ${method} ${path}`)
}

export function createStorybookFetch() {
  return Object.assign(storybookFetch, {
    raw: storybookFetch,
    native: typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined,
    create: () => createStorybookFetch(),
  })
}

export function installStorybookMocks() {
  if (typeof window !== 'undefined') {
    document.cookie = 'tamago_onboarded=true; path=/; SameSite=Lax'
    if (window.location.pathname === '/welcome') {
      window.history.replaceState(null, '', `/iframe.html${window.location.search}`)
    }
  }

  const g = globalThis as Record<string, unknown>
  g.__tamagoStorybookFetch = storybookFetch
  g.$fetch = createStorybookFetch()

  if (runtime.installed) return
  runtime.installed = true

  if (typeof HTMLAnchorElement !== 'undefined') {
    const origClick = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (this.hasAttribute('download')) {
        runtime.lastDownloadedFilename = this.getAttribute('download') || 'download'
        return
      }
      return origClick.call(this)
    }
  }

  // Stub SyncEngine so background timers / online events never run in Storybook
  const engine = syncEngine as unknown as {
    start: () => void
    stop: () => void
    triggerSync: () => Promise<void>
    refreshPendingCount: () => Promise<void>
    reconcileFromCloud: () => Promise<boolean>
    setDeviceId: (id: string) => void
  }
  engine.start = () => {}
  engine.stop = () => {}
  engine.triggerSync = async () => {}
  engine.refreshPendingCount = async () => {}
  engine.reconcileFromCloud = async () => true
  engine.setDeviceId = () => {}

  // Stub LocalRouter and LocalWorkerClient so SQLite WASM / OPFS Web Worker never boots
  localRouter.dispatch = (url, opts) => storybookFetch(url, opts) as Promise<never>

  const worker = localWorker as unknown as Record<string, unknown>
  worker.init = async () => {}
  worker.callWorker = async () => ({})
  worker.dispatchRoute = (method: string, path: string, query?: Record<string, unknown>, body?: unknown) =>
    storybookFetch(path, { method, query, body })
  worker.exportData = async () => {
    if (runtime.exportError) {
      throw new Error(runtime.exportError)
    }
    return {
      version: 1,
      exportedAt: '2026-12-01T10:00:00.000Z',
      sizes: currentSizes(),
      clients: currentClients(),
      production: [],
      sales: runtime.sales,
    }
  }
  worker.importSnapshot = async () => ({ success: true })
  worker.clearLocalData = async () => ({ success: true })
  worker.reconcileFromSnapshot = async () => ({ success: true })
  worker.markSnapshotExported = async () => ({ success: true })
  worker.getSyncStatus = async () => ({
    syncState: syncEngine.getState(),
    pendingOutboxCount: syncEngine.getState().pendingCount,
    failedOutboxCount: runtime.failedMutations.length,
    needsReconcile: false,
  })
  worker.getLocalDataSummary = async () => structuredClone(runtime.localDataSummary)
  worker.getFailedMutations = async () => ({ mutations: structuredClone(runtime.failedMutations) })
  worker.retryFailedMutation = async (id: string) => {
    runtime.failedMutations = runtime.failedMutations.filter(m => m.id !== id)
    setStorybookSyncState({ failedCount: runtime.failedMutations.length })
    return { retried: true, remainingFailedCount: runtime.failedMutations.length }
  }
  worker.retryAllFailedMutations = async () => {
    runtime.failedMutations = []
    setStorybookSyncState({ failedCount: 0 })
    return { success: true }
  }
  worker.discardFailedMutation = async (id: string): Promise<DiscardMutationResult> => {
    runtime.failedMutations = runtime.failedMutations.filter(m => m.id !== id)
    setStorybookSyncState({ failedCount: runtime.failedMutations.length })
    return {
      discarded: true,
      remainingPendingCount: syncEngine.getState().pendingCount,
      remainingFailedCount: runtime.failedMutations.length,
      needsReconcile: false,
    }
  }
  worker.updateSyncState = async () => ({ success: true })
  worker.setDeviceId = async (deviceId: string) => ({ deviceId })
  worker.retryOpfsLock = async () => {
    localWorker.opfsLockRetrying.value = true
    await Promise.resolve()
    localWorker.opfsLockRetrying.value = false
    if (runtime.opfsRetryResult) {
      localWorker.opfsLocked.value = false
      return true
    }
    return false
  }
}

function setSyncEngineState(partial: Partial<SyncEngineState>) {
  const engine = syncEngine as unknown as {
    setState?: (p: Partial<SyncEngineState>) => void
  }
  if (typeof engine.setState === 'function') {
    engine.setState(partial)
  }
}

const storybookRoute = reactive({
  path: '/farm',
  fullPath: '/farm',
  query: {},
  params: {},
  hash: '',
  name: undefined,
  matched: [],
  meta: {},
  redirectedFrom: undefined,
}) as unknown as RouteLocationNormalizedLoaded

export function setStorybookRoute(path: string) {
  storybookRoute.path = path
  storybookRoute.fullPath = path
}

export function seedStorybookState() {
  if (typeof document !== 'undefined') {
    document.body.style.pointerEvents = ''
    document.body.style.overflow = ''
    const root = document.getElementById('storybook-root')
    if (root) {
      root.removeAttribute('aria-hidden')
      root.removeAttribute('data-aria-hidden')
    }
  }
  installStorybookMocks()
  resetRuntimeFixtures()

  const tierCookie = useCookie<string>(TIER_COOKIE_NAME, { default: () => 'premium', path: '/' })
  tierCookie.value = 'premium'

  const onboardedCookie = useCookie<string | null>('tamago_onboarded', { default: () => 'true', path: '/' })
  onboardedCookie.value = 'true'

  setStorybookRoute('/farm')
  try {
    provide(PageRouteSymbol, storybookRoute)
  }
  catch {
    // ignore outside Vue setup
  }

  const me = useState<MeResponse | null>('me', () => structuredClone(STORY_ME))
  me.value = structuredClone(STORY_ME)
  runtimeMeSnapshot = cloneMe(me.value)

  const meStatus = useState<string>('me:status', () => 'ready')
  meStatus.value = 'ready'

  const sizesVersion = useState<number>('farm:sizes-version', () => 0)
  sizesVersion.value = 0

  const clientsState = useState('clients:state', () => ({
    farmId: STORY_FARM_ID,
    status: 'ready',
    loaded: true,
    clients: structuredClone(STORY_CLIENTS),
    failures: 0,
  }))
  clientsState.value = {
    farmId: STORY_FARM_ID,
    status: 'ready',
    loaded: true,
    clients: structuredClone(STORY_CLIENTS),
    failures: 0,
  }

  const onHandState = useState('on-hand:state', () => ({
    farmId: STORY_FARM_ID,
    bySize: {
      'size-small': { status: 'ready', eggs: 240 },
      'size-medium': { status: 'ready', eggs: 360 },
      'size-large': { status: 'ready', eggs: 450 },
      'size-jumbo': { status: 'ready', eggs: 150 },
    },
  }))
  onHandState.value = {
    farmId: STORY_FARM_ID,
    bySize: {
      'size-small': { status: 'ready', eggs: 240 },
      'size-medium': { status: 'ready', eggs: 360 },
      'size-large': { status: 'ready', eggs: 450 },
      'size-jumbo': { status: 'ready', eggs: 150 },
    },
  }

  const ordersState = useState('orders:state', () => ({
    farmId: STORY_FARM_ID,
    status: 'ready',
    filters: defaultOrdersFilters(),
    hasAny: true,
    total: STORY_ORDERS.length,
    orders: structuredClone(STORY_ORDERS),
    loadingMore: false,
    failures: 0,
  }))
  ordersState.value = {
    farmId: STORY_FARM_ID,
    status: 'ready',
    filters: defaultOrdersFilters(),
    hasAny: true,
    total: STORY_ORDERS.length,
    orders: structuredClone(STORY_ORDERS),
    loadingMore: false,
    failures: 0,
  }

  const salesState = useState('sales:state', () => ({
    farmId: STORY_FARM_ID,
    status: 'ready',
    filters: defaultSalesFilters(),
    hasAny: true,
    total: STORY_SALES.length,
    sales: structuredClone(STORY_SALES),
    loadingMore: false,
    failures: 0,
  }))
  salesState.value = {
    farmId: STORY_FARM_ID,
    status: 'ready',
    filters: defaultSalesFilters(),
    hasAny: true,
    total: STORY_SALES.length,
    sales: structuredClone(STORY_SALES),
    loadingMore: false,
    failures: 0,
  }

  // Seed & reset Admin Control Plane state
  useState<boolean>('admin:accessDenied', () => false).value = false
  useState<AdminMetricsResponse | null>('admin:metrics', () => null).value = structuredClone(STORY_ADMIN_METRICS)
  useState<AdminTenantItem[]>('admin:tenants', () => []).value = structuredClone(STORY_ADMIN_TENANTS)
  useState<number>('admin:tenantsTotal', () => 0).value = STORY_ADMIN_TENANTS.length
  useState<AdminInviteCodeItem[]>('admin:inviteCodes', () => []).value = structuredClone(STORY_ADMIN_INVITE_CODES)
  useState<AdminUserItem[]>('admin:users', () => []).value = structuredClone(STORY_ADMIN_USERS)
  useState<number>('admin:usersTotal', () => 0).value = STORY_ADMIN_USERS.length
  useState<AdminMigrationsResponse | null>('admin:migrations', () => null).value = structuredClone(STORY_ADMIN_MIGRATIONS)
  useState<AdminSyncTelemetryItem[]>('admin:syncTelemetry', () => []).value = structuredClone(STORY_ADMIN_SYNC_TELEMETRY)
  useState<AdminAuditLogItem[]>('admin:auditLogs', () => []).value = structuredClone(STORY_ADMIN_AUDIT_LOGS)
  useState<number>('admin:auditTotal', () => 0).value = STORY_ADMIN_AUDIT_LOGS.length

  // Reset Sync, LocalReplaceGuard, and OPFS lock singletons
  useSync().closeConflictsModal()
  setSyncEngineState({
    status: 'local_only',
    pendingCount: 0,
    failedCount: 0,
    needsReconcile: false,
    lastSyncedAt: null,
    lastRemoteUpdateAt: null,
    lastError: null,
  })

  const { guardState } = useLocalReplaceGuard()
  guardState.value = {
    open: false,
    summary: null,
    confirming: false,
    errorMessage: null,
    resolve: null,
    onConfirmReplace: null,
  }

  localWorker.opfsLocked.value = false
  localWorker.opfsLockRetrying.value = false
}

export function withStorybookSetup(setupFn: () => void) {
  return () => ({
    setup() {
      setupFn()
    },
    template: '<story />',
  })
}

export function setStorybookFarm(
  patch: Partial<FarmSummary> & {
    tier?: 'free' | 'premium'
    isFree?: boolean
    email?: string
  },
) {
  const me = useState<MeResponse | null>('me')
  const current = me.value ?? structuredClone(STORY_ME)
  const { tier, isFree, email, ...farmPatch } = patch
  const nextTier = tier ?? (isFree ? 'free' : current.tier ?? 'premium')
  const nextIsFree = isFree ?? nextTier === 'free'
  const tierCookie = useCookie<string>(TIER_COOKIE_NAME, { default: () => 'premium', path: '/' })
  tierCookie.value = nextTier
  me.value = {
    email: email ?? current.email,
    tier: nextTier,
    isFree: nextIsFree,
    farm: current.farm
      ? {
          ...current.farm,
          ...farmPatch,
          sizes: farmPatch.sizes ? structuredClone(farmPatch.sizes) : current.farm.sizes,
        }
      : null,
  }
  runtimeMeSnapshot = cloneMe(me.value)
}

export function setStorybookOnHand(
  bySize: Record<string, { status: 'loading' | 'ready' | 'error', eggs: number | null }>,
) {
  const onHandState = useState<{
    farmId: string
    bySize: Record<string, { status: 'loading' | 'ready' | 'error', eggs: number | null }>
  } | null>('on-hand:state')
  onHandState.value = {
    farmId: STORY_FARM_ID,
    bySize: structuredClone(bySize),
  }
}

export function setStorybookSyncState(
  opts: Partial<SyncEngineState> & {
    failedMutations?: FailedOutboxMutation[]
    conflictsModalOpen?: boolean
  },
) {
  const { failedMutations, conflictsModalOpen, ...enginePatch } = opts
  const sync = useSync()
  if (failedMutations !== undefined) {
    runtime.failedMutations = structuredClone(failedMutations)
    if (enginePatch.failedCount === undefined) {
      enginePatch.failedCount = failedMutations.length
    }
  }
  setSyncEngineState(enginePatch)
  if (conflictsModalOpen !== undefined) {
    if (conflictsModalOpen) sync.openConflictsModal()
    else sync.closeConflictsModal()
  }
}

export function setStorybookReplaceGuard(opts: {
  open?: boolean
  summary?: LocalDataSummary | null
  confirming?: boolean
  errorMessage?: string | null
  exportError?: string | null
}) {
  const { guardState } = useLocalReplaceGuard()
  if (opts.exportError !== undefined) {
    runtime.exportError = opts.exportError
  }
  guardState.value = {
    open: opts.open ?? false,
    summary: opts.summary === undefined ? structuredClone(STORY_LOCAL_SUMMARY) : opts.summary,
    confirming: opts.confirming ?? false,
    errorMessage: opts.errorMessage ?? null,
    resolve: null,
    onConfirmReplace: async () => {},
  }
}

export function setStorybookOpfsLock(opts: {
  locked?: boolean
  retrying?: boolean
  retryResult?: boolean
}) {
  if (opts.locked !== undefined) localWorker.opfsLocked.value = opts.locked
  if (opts.retrying !== undefined) localWorker.opfsLockRetrying.value = opts.retrying
  if (opts.retryResult !== undefined) runtime.opfsRetryResult = opts.retryResult
}

export function setStorybookApiOverride(override: StorybookApiOverride | null) {
  runtime.apiOverride = override
}

export function setStorybookAdminData(patch: Partial<Pick<
  StorybookRuntime,
  | 'adminMetrics'
  | 'adminTenants'
  | 'adminTenantDetails'
  | 'adminInviteCodes'
  | 'adminUsers'
  | 'adminMigrations'
  | 'adminSyncTelemetry'
  | 'adminAuditLogs'
  | 'adminChangeLog'
  | 'adminSyncIssues'
>>) {
  Object.assign(runtime, structuredClone(patch))
}

export function getLastDownloadedFilename(): string | null {
  return runtime.lastDownloadedFilename
}

export function createStubOrderMutations(overrides: {
  saving?: boolean
  pendingIds?: string[]
  create?: (input: OrderInput) => Promise<OrderResult<CreateOrderResponse>>
  update?: (order: Pick<Order, 'id' | 'version'>, input: OrderInput) => Promise<OrderResult<OrderChangeResponse>>
  setStatus?: (id: string, status: OrderManualStatus) => Promise<OrderResult<OrderChangeResponse>>
  cancel?: (id: string) => Promise<OrderResult<OrderChangeResponse>>
  closeShort?: (order: Pick<Order, 'id' | 'version'>) => Promise<OrderResult<OrderChangeResponse>>
  deliver?: (id: string, input: DeliverInput, confirmShortfall?: boolean) => Promise<OrderResult<DeliverOrderResponse>>
} = {}): OrderMutations {
  const saving = ref(overrides.saving ?? false)
  const pendingIds = ref<readonly string[]>(overrides.pendingIds ?? [])
  const api = storybookFetch as OrderApi

  return markRaw({
    saving,
    pendingIds,
    resetCreate: () => {},
    resetDeliver: () => {},
    create: overrides.create ?? (async (input) => {
      const data = await api<CreateOrderResponse>('/api/orders', { method: 'POST', body: { submissionId: 'story-sub', ...input } })
      return { ok: true, data }
    }),
    update: overrides.update ?? (async (order, input) => {
      const data = await api<OrderChangeResponse>(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: 'PUT',
        body: { version: order.version, ...input },
      })
      return { ok: true, data }
    }),
    setStatus: overrides.setStatus ?? (async (id, status) => {
      const data = await api<OrderChangeResponse>(`/api/orders/${encodeURIComponent(id)}/status`, {
        method: 'POST',
        body: { status },
      })
      return { ok: true, data }
    }),
    cancel: overrides.cancel ?? (async (id) => {
      const existing = runtime.orders.find(o => o.id === id) ?? STORY_ORDERS[0]!
      const cancelled: OrderDetail = {
        ...toOrderDetail(existing),
        id,
        status: 'cancelled',
        cancelledAt: '2026-12-01',
        version: existing.version + 1,
      }
      return { ok: true, data: { order: cancelled, changed: true } }
    }),
    closeShort: overrides.closeShort ?? (async (order) => {
      const existing = runtime.orders.find(o => o.id === order.id) ?? STORY_ORDERS[0]!
      const closed: OrderDetail = {
        ...toOrderDetail(existing),
        id: order.id,
        status: 'fulfilled',
        closedShortAt: '2026-12-01',
        lines: existing.lines.map(l => ({ ...l, droppedEggs: l.remainingEggs, remainingEggs: 0 })),
        version: order.version + 1,
      }
      return { ok: true, data: { order: closed, changed: true } }
    }),
    deliver: overrides.deliver ?? (async (id, input) => {
      const existing = runtime.orders.find(o => o.id === id) ?? STORY_ORDERS[0]!
      const eggsPerTray = currentMeSnapshot().farm?.eggsPerTray ?? 30
      const saleLines = input.lines.map((l) => {
        const ol = existing.lines.find(x => x.sizeId === l.sizeId)
        const pricePerTray = ol?.pricePerTray ?? 240
        return {
          sizeId: l.sizeId,
          eggs: l.eggs,
          pricePerTray,
          lineTotal: computeLineTotal(pricePerTray, l.eggs, eggsPerTray),
        }
      })
      const sale: Sale = {
        id: `sale-${++runtime.nextSeq}`,
        saleNumber: runtime.nextSeq,
        type: 'delivery',
        clientId: existing.clientId,
        saleDate: input.deliveredDate,
        orderId: existing.id,
        orderNumber: existing.orderNumber,
        lines: saleLines,
        saleTotal: saleLines.reduce((sum, l) => sum + l.lineTotal, 0),
        version: 1,
        voidedAt: null,
      }
      return {
        ok: true,
        data: {
          order: { ...toOrderDetail(existing), version: existing.version + 1 },
          sale,
          replayed: false,
        },
      }
    }),
  })
}

export function createStubSaleMutations(overrides: {
  saving?: boolean
  pendingIds?: string[]
  create?: (input: SaleInput, confirmShortfall?: boolean) => Promise<SaleResult<CreateSaleResponse>>
  update?: (sale: Pick<Sale, 'id' | 'version'>, input: SaleInput, confirmShortfall?: boolean) => Promise<SaleResult<SaleChangeResponse>>
  voidSale?: (sale: Pick<Sale, 'id' | 'version'>) => Promise<SaleResult<VoidSaleResponse>>
} = {}): SaleMutations {
  const saving = ref(overrides.saving ?? false)
  const pendingIds = ref<readonly string[]>(overrides.pendingIds ?? [])
  const api = storybookFetch as SaleApi

  return markRaw({
    saving,
    pendingIds,
    resetCreate: () => {},
    create: overrides.create ?? (async (input, confirmShortfall = false) => {
      const data = await api<CreateSaleResponse>('/api/sales', {
        method: 'POST',
        body: { submissionId: 'story-sub', ...input, confirmShortfall },
      })
      return { ok: true, data }
    }),
    update: overrides.update ?? (async (sale, input, confirmShortfall = false) => {
      const data = await api<SaleChangeResponse>(`/api/sales/${encodeURIComponent(sale.id)}`, {
        method: 'PUT',
        body: { version: sale.version, ...input, confirmShortfall },
      })
      return { ok: true, data }
    }),
    voidSale: overrides.voidSale ?? (async (sale) => {
      const existing = runtime.sales.find(s => s.id === sale.id) ?? STORY_SALES[0]!
      const voidedSale: Sale = {
        ...structuredClone(existing),
        id: sale.id,
        voidedAt: '2026-12-01',
        version: sale.version + 1,
      }
      let linkedOrder: OrderDetail | null = null
      if (existing.orderId) {
        const found = runtime.orders.find(o => o.id === existing.orderId)
        if (found) {
          const detail = toOrderDetail(found)
          const after = orderAfterVoid(detail, existing.id)
          linkedOrder = {
            ...detail,
            status: after.status,
            deliveryCount: Math.max(0, detail.deliveryCount - 1),
            voidedDeliveryCount: detail.voidedDeliveryCount + 1,
          }
        }
      }
      return { ok: true, data: { sale: voidedSale, changed: true, order: linkedOrder } }
    }),
  })
}
