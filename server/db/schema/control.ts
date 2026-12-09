// Control DB schema (Turso main database): maps Firebase Auth users to tenants and their isolated Turso DBs.
import { sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const tenants = sqliteTable('tenants', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  tier: text('tier', { enum: ['free', 'premium'] }).notNull().default('free'),
  eggsPerTray: integer('eggs_per_tray').notNull().default(30),
  currency: text('currency').notNull().default('PHP'),
  /** Turso database URL or local SQLite file URL (e.g. libsql://farm-xyz.turso.io or file:local-tenant.db) */
  dbUrl: text('db_url').notNull(),
  /** Scoped Turso database auth token (empty string for local file: URLs) */
  dbAuthToken: text('db_auth_token').notNull().default(''),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
})

export const memberships = sqliteTable(
  'memberships',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    /** Firebase Auth UID */
    userId: text('user_id').notNull(),
    createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
    updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
  },
  table => [
    uniqueIndex('memberships_user_id_key').on(table.userId),
  ],
)

export const admins = sqliteTable(
  'admins',
  {
    id: text('id').primaryKey(),
    /** Firebase Auth UID */
    userId: text('user_id').notNull(),
    /** Lowercased operator email */
    email: text('email').notNull(),
    /** Operator role permissions */
    role: text('role', { enum: ['superadmin', 'support', 'viewer'] }).notNull().default('superadmin'),
    /** Status flag: 1 = active operator, 0 = suspended/revoked */
    isActive: integer('is_active').notNull().default(1),
    createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
    updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
  },
  table => [
    uniqueIndex('admins_user_id_key').on(table.userId),
    index('admins_email_idx').on(table.email),
  ],
)

export const adminAuditLogs = sqliteTable(
  'admin_audit_logs',
  {
    id: text('id').primaryKey(),
    operatorEmail: text('operator_email').notNull(),
    actionType: text('action_type', {
      enum: [
        'tenant_provision',
        'tenant_settings_update',
        'user_assign',
        'user_transfer',
        'user_unlink',
        'user_password_reset',
        'schema_migration',
        'sync_snapshot_reset',
        'operator_login',
        'invite_code_create',
        'invite_code_revoke',
        'invite_request_issue',
        'invite_request_dismiss',
      ],
    }).notNull(),
    targetId: text('target_id').notNull(), // Tenant ID or User UID
    summary: text('summary').notNull(),
    details: text('details'), // Optional serialized JSON payload/diff
    createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  },
  table => [
    index('admin_audit_logs_created_at_idx').on(table.createdAt),
    index('admin_audit_logs_operator_idx').on(table.operatorEmail),
  ],
)

export const inviteCodes = sqliteTable(
  'invite_codes',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull(),
    email: text('email'),
    note: text('note'),
    status: text('status', { enum: ['active', 'redeemed', 'revoked'] }).notNull().default('active'),
    redeemedByTenantId: text('redeemed_by_tenant_id').references(() => tenants.id, { onDelete: 'set null' }),
    redeemedByUserId: text('redeemed_by_user_id'),
    redeemedAt: text('redeemed_at'),
    expiresAt: text('expires_at'),
    createdByEmail: text('created_by_email').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  table => [
    uniqueIndex('invite_codes_code_key').on(table.code),
    index('invite_codes_status_idx').on(table.status),
    index('invite_codes_created_at_idx').on(table.createdAt),
  ],
)

export const inviteRequests = sqliteTable(
  'invite_requests',
  {
    id: text('id').primaryKey(),
    /** Normalized lowercase, trimmed requester email */
    email: text('email').notNull(),
    /** Optional farm name provided by the requester (trimmed, max 120 chars) */
    farmName: text('farm_name'),
    status: text('status', { enum: ['pending', 'issued', 'dismissed'] }).notNull().default('pending'),
    /** Linked single-use invite code once issued */
    inviteCodeId: text('invite_code_id').references(() => inviteCodes.id, { onDelete: 'set null' }),
    reviewedByEmail: text('reviewed_by_email'),
    reviewedAt: text('reviewed_at'),
    createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
    updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
  },
  table => [
    index('invite_requests_status_idx').on(table.status),
    index('invite_requests_created_at_idx').on(table.createdAt),
    index('invite_requests_email_idx').on(table.email),
    uniqueIndex('invite_requests_pending_email_key')
      .on(table.email)
      .where(sql`${table.status} = 'pending'`),
  ],
)

export type ControlTenantRow = typeof tenants.$inferSelect
export type ControlMembershipRow = typeof memberships.$inferSelect
export type ControlAdminRow = typeof admins.$inferSelect
export type NewControlAdminRow = typeof admins.$inferInsert
export type ControlAdminAuditLogRow = typeof adminAuditLogs.$inferSelect
export type NewControlAdminAuditLogRow = typeof adminAuditLogs.$inferInsert
export type ControlInviteCodeRow = typeof inviteCodes.$inferSelect
export type NewControlInviteCodeRow = typeof inviteCodes.$inferInsert
export type ControlInviteRequestRow = typeof inviteRequests.$inferSelect
export type NewControlInviteRequestRow = typeof inviteRequests.$inferInsert
