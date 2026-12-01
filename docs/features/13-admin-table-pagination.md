# Feature: Admin Table Pagination

**Status:** done
**Owner sections:** PM → §1–2 · UX → §2.5 · Architect → §3 · Backend/Frontend → §4 · QA → §5

---

## 1. Story (PM)
As a platform admin, I want consistent pagination, debounced search, and filter-aware total counts across all 8 tables and lists in the Platform Admin Console (`app/pages/admin/index.vue` and `app/components/admin/*`) so that I can browse growing lists of farms, users, invite codes, audit logs, sync telemetry, and migrations without slow loads, Vercel serverless timeouts, or losing access to full farm-picker options.

**Why now / spec reference:** Platform Admin Console tables currently load unbounded or hardcoded-limit datasets, fan out to all tenant DBs on telemetry/migration views, ignore `query` filters in audit log `total` counts, and couple `AdminUserTransferModal.vue`'s destination farm dropdown to the paginated tenants table.

## 2. Acceptance criteria (PM)
Testable, numbered. Include empty/error states and mobile.
- [ ] AC1 — **Shared pagination component (`AdminTablePagination.vue`)**: Uses Nuxt UI v4 `UPagination`, displays `"Showing X–Y of Z"` range copy, hides page controls when `total <= limit`, and renders cleanly without horizontal overflow on both desktop tables and mobile (~375px) card lists.
- [ ] AC2 — **Debounced search & page reset**: Search inputs on Audit Logs, Tenants, and Users debounce by ~250–300ms before triggering a fetch/filter, and reset `page = 1` whenever search text or any filter changes.
- [ ] AC3 — **Audit Logs (`AdminAuditLogsTab.vue`)**: Server-side pagination with default `50`/page and page-size options `10`, `20`, `50`. `total` reflects the active `query` and filters (fixing the bug in `admin-audit.ts` where `query` is ignored for `total` and all IDs are loaded).
- [ ] AC4 — **Sync Change Log (`AdminSyncInspectorDrawer.vue`)**: Server-side pagination with default `50`/page, decoupled from the `issues` fetch so paging the change log does not re-fetch sync issues.
- [ ] AC5 — **Sync Issues (`AdminSyncInspectorDrawer.vue`)**: Server-side pagination with default `20`/page and accurate `total` count (replacing the hardcoded `LIMIT 50`).
- [ ] AC6 — **Tenants / Farms (`AdminTenantsTab.vue` & `AdminUserTransferModal.vue`)**: Server-side SQL pagination in Control DB with default `20`/page and page-size options `10`, `20`, `50`. `AdminUserTransferModal.vue`'s destination farm dropdown is decoupled from the paginated table so it still lists all farms regardless of the active page or search filter.
- [ ] AC7 — **Invite Codes (`AdminTenantsTab.vue`)**: Server-side SQL pagination in Control DB with default `10`/page and status filter (`all`, `active`, `redeemed`, `revoked`). Creating a new invite code re-fetches page 1 so `total` and the visible slice stay accurate.
- [ ] AC8 — **Users (`AdminUsersTab.vue`)**: Client-side pagination over `admin.users` with default `20`/page and page-size options `10`, `20`, `50`, keeping the `All` / `Tenant Users` / `Platform Admins` pill counts accurate across all loaded users.
- [ ] AC9 — **Sync Telemetry (`AdminSyncTelemetryTab.vue`)**: Server-side pagination of `controlSchema.tenants` *before* fanning out to per-tenant Turso DBs (protects against Vercel serverless timeouts), with default `20`/page.
- [ ] AC10 — **Fleet Migrations (`AdminMigrationsTab.vue`)**: Client-side pagination over `migrations.tenants` with default `20`/page and status filter pills (`All`, `Up to Date`, `Pending`, `Error`), so turning pages does not re-probe all tenant DBs.
- [ ] AC11 — **Empty, error & mobile states**: When `total === 0` (either no data or no filter matches), an empty-state message is shown and pagination controls are hidden without broken `"Showing 1–0 of 0"` copy. Server errors surface a clear error state without breaking pagination controls. All 8 paginated views remain usable at ~375px mobile width.
- [ ] AC12 — **Tests & Storybook**: Unit tests and Storybook stories are added/updated for `AdminTablePagination.vue` and all modified admin components/endpoints.

**Out of scope:**
- Linked Members list in `AdminTenantDrawer.vue` (not paginated in this feature).
- Firebase Auth `> 1000` user cursor pagination (`listUsers(1000)` remains the ceiling for now).
- Non-admin farm-owner screens.

**Open questions for owner:**
- None (internal platform admin tooling; page sizes and defaults are defined above).

## 2.5 UX design (UX Designer)

### Flow
All 8 paginated views in the Platform Admin Console (`AdminTenantsTab.vue` Tenants & Invite Codes, `AdminUsersTab.vue`, `AdminAuditLogsTab.vue`, `AdminSyncTelemetryTab.vue`, `AdminMigrationsTab.vue`, and `AdminSyncInspectorDrawer.vue` Change Log & Sync Issues) follow the same interaction pattern:

1. **Initial load:** Admin opens a tab (or opens the Sync Inspector drawer). Page `1` loads automatically with the view's default page size (`10`, `20`, or `50`).
2. **Browsing pages (1 tap):** Admin taps a page number or Prev/Next button in `AdminTablePagination` below the table/cards.
   - Server-paginated views fetch `(page, limit, activeFilters)` and scroll/keep focus at the top of the table or drawer body.
   - Client-paginated views (Users, Fleet Migrations) slice the already-loaded array in memory with zero network calls.
   - In `AdminSyncInspectorDrawer.vue`, paging **Change Log** only re-fetches `changes`, and paging **Sync Issues** only re-fetches `issues`.
3. **Changing page size (2 taps):** Admin opens the `Rows per page` `USelect` (`10`, `20`, `50`), picks a new size → resets `page = 1` and updates the visible slice.
4. **Searching & filtering (1 tap for filter / type-and-pause for search):**
   - Typing in search (`Audit Logs`, `Tenants`, `Users`) debounces **~250–300ms**, resets `page = 1`, and fetches/filters.
   - Changing a filter (`Tenants` tier `USelect`, `Invite Codes` status filter, `Users` role pills, `Migrations` status pills, `Sync Inspector` entity `USelect`) immediately resets `page = 1` and updates results.
   - Creating a new invite code in `AdminTenantsTab.vue` resets Invite Codes to `page = 1` and re-fetches so the new code appears at the top with an accurate `total`.
5. **Main-path tap count:**
   - **Next / specific page:** **1 tap**.
   - **Filter by status/role + browse:** **1–2 taps**.
   - **Change rows per page:** **2 taps** (open `USelect` → select size).

---

### Layouts

#### 1. Shared `AdminTablePagination.vue` bar
Sits directly below the desktop `<table>` container (`hidden md:block`) and below the mobile card stack (`md:hidden`) in each tab, and at the bottom of the active sub-tab list inside `AdminSyncInspectorDrawer.vue`.

**Desktop (≥ 768px)**
```
+-------------------------------------------------------------------------+
| Showing 1–20 of 84          Rows per page: [ 20 v ]   <  1  2  3  4  5 > |
| (text-xs text-muted)        (USelect size="xs")       (UPagination)     |
+-------------------------------------------------------------------------+
```
- Single horizontal row (`flex items-center justify-between gap-4 pt-2`).
- Left: range copy (`Showing X–Y of Z`).
- Right: optional `Rows per page` `USelect` (`10`, `20`, `50`) + `UPagination` (`:show-edges="true"`, `:sibling-count="1"`).

**Mobile (~375px)**
```
+---------------------------------------+
|          Showing 1–20 of 84           |  <- centered, text-xs text-muted
|                                       |
|    <   1   2   3   ...   5   >        |  <- UPagination (min-h-11 buttons,
|                                       |     compact sibling-count=0/1)
|       Rows per page: [ 20 v ]         |  <- USelect (min-h-11, centered)
+---------------------------------------+
```
- Stacked vertical layout (`flex flex-col items-center gap-3 pt-2`) so nothing overflows horizontally at 375px.
- All interactive controls (`UPagination` buttons and `USelect` trigger) have `min-h-11` (≥ 44px tap target) on mobile.

#### 2. Placement in Tabs (Desktop Table / Mobile Cards)
```
[ Toolbar: UInput search (debounced) + USelect / Filter Pills ]
[ Table (md+) OR Card Stack (<md) ]
[ AdminTablePagination.vue ]   <-- hidden when total === 0; page buttons hidden when total <= limit
```

- **Invite Codes (`AdminTenantsTab.vue`):** Adds status filter pills (`All`, `Active`, `Redeemed`, `Revoked`) in the Invite Codes header/toolbar above the table/cards, and `AdminTablePagination` below.
- **Fleet Migrations (`AdminMigrationsTab.vue`):** Adds status filter pills (`All`, `Up to Date`, `Pending`, `Error`) with counts above the table, and `AdminTablePagination` below.
- **Sync Inspector (`AdminSyncInspectorDrawer.vue`):** Inside the `UModal` scrollable content (`max-h-[85vh]`), `AdminTablePagination` sits directly below the active stream (`Change Log` or `Sync Issues`), with independent page state per sub-tab. On ~375px mobile, `UPagination` uses compact controls (`sibling-count="0"`, `show-edges`) so it fits inside the modal padding without horizontal scroll.

---

### States

| State | Behavior & UI |
|---|---|
| **Default** | Displays current page items (`X–Y`), range copy `Showing X–Y of Z`, `Rows per page` selector (where enabled), and `UPagination`. |
| **Loading (initial / tab switch)** | Existing `USkeleton` list (`h-14` / `h-16` rounded-xl) replaces the table/cards; `AdminTablePagination` is hidden while initial data loads (`total === 0` or loading with no prior rows). |
| **Loading (page / filter change with existing rows)** | Subtle loading state: keep `AdminTablePagination` visible (with `disabled` / `aria-busy="true"` on page buttons so layout doesn't jump) and dim the table/cards (`opacity-60 pointer-events-none transition-opacity`) or show a thin progress/spinner indicator until the new slice arrives. |
| **Empty (`total === 0`, no data)** | Render the view's empty-state card (icon + heading + description + primary CTA if applicable). **Hide `AdminTablePagination` completely** — never show `"Showing 1–0 of 0"`. |
| **Empty (`total === 0`, search/filter has no matches)** | Render filter empty-state card with `"Clear Filters"` / `"Show All ..."` `UButton` (resets filters + `page = 1`). **Hide `AdminTablePagination` completely.** |
| **Single-page (`0 < total <= limit`)** | Show `"Showing 1–Z of Z"` (and `Rows per page` if `total > 10` or if the view supports `10`/`20`/`50` so the admin can still shrink page size), and **hide `UPagination` page buttons**. |
| **Server error** | Show an inline `UAlert` (`color="error"`, `variant="subtle"`, `icon="i-lucide-alert-circle"`) with a `"Retry"` `UButton` (`min-h-11 sm:min-h-9`). Keep `AdminTablePagination` visible if prior rows remain, or hide it if no rows are loaded; never break page state on a failed fetch. |

---

### Copy

- **Range label:** `Showing {start}–{end} of {total}` (e.g., `Showing 1–20 of 84`).
  - Toolbar summary spans (e.g., in `AdminAuditLogsTab.vue`, `AdminTenantsTab.vue`, `AdminUsersTab.vue`) should either be removed to avoid duplicate counts or match `Showing {start}–{end} of {total}`.
- **Page size label:** `Rows per page` (accessible `aria-label="Rows per page"` on `USelect`).
- **Invite status filter labels (`AdminTenantsTab.vue`):**
  - `All` · `Active` · `Redeemed` · `Revoked`
- **Migration status filter pill labels (`AdminMigrationsTab.vue`):**
  - `All` · `Up to Date` · `Pending` · `Error`
  - Each pill includes an icon or count badge so status is never conveyed by color alone (`All`, `✓ Up to Date`, `⚠ Pending`, `✕ Error`).
- **Empty states (filter no-match):**
  - Invite Codes: `No {status} invite codes found.` + button `Show All Codes`
  - Migrations: `No {status} tenant databases.` + button `Show All Tenants`
  - Sync Change Log: `No change log records match the current filter.`
  - Sync Issues: `✓ No sync conflicts or rejected mutations recorded.`
- **Server error:**
  - Title: `Couldn't load {section}` (e.g., `Couldn't load audit logs`, `Couldn't load farms`)
  - Description: `Check your connection and try again.`
  - Button: `Retry`
- **Accessibility:**
  - `aria-label="Pagination"` on `UPagination` nav wrapper.
  - `aria-label="Rows per page"` on page-size `USelect`.
  - `aria-pressed` on all filter pills (`Users`, `Invite Codes`, `Migrations`).
  - Tap targets ≥ 44px (`min-h-11 min-w-11`) on mobile for all page buttons, filter pills, and selects.

---

### Data the UI needs (for the architect)
1. **Standard paginated response envelope** for all server-paginated endpoints (`audit`, `tenants`, `inviteCodes`, `syncTelemetry`, `syncChangeLog`, `syncIssues`):
   - `items` (or existing key like `logs`, `tenants`, `codes`, `changes`, `issues`), `total` (accurate count *after* `search` and `filter` are applied), `page`, `limit`.
2. **Independent `total` & `page` state in `useAdmin()`** for:
   - `audit`: `page`, `limit` (default `50`), `total` (reflecting `query`).
   - `tenants`: `page`, `limit` (default `20`), `total` (reflecting `search` + `tier`).
   - `inviteCodes`: `page`, `limit` (default `10`), `total`, `statusFilter` (`all | active | redeemed | revoked`).
   - `syncTelemetry`: `page`, `limit` (default `20`), `total`.
   - `syncChangeLog` & `syncIssues`: separate `page`, `limit` (`50` / `20`), `total` inside `AdminSyncInspectorDrawer.vue` so paging one does not re-fetch the other.
3. **Full farm picker list for `AdminUserTransferModal.vue`:**
   - A lightweight unpaginated list (or `limit=all` / dedicated `tenantOptions` fetch of `{ id, name }`) decoupled from the paginated `admin.tenants` table so transferring/assigning a user always shows every farm regardless of the Tenants tab's active page or search.
4. **Users & Migrations client-side totals:**
   - `AdminUsersTab.vue` needs the full `admin.users` array (up to Firebase `1000` ceiling) to keep `All` / `Tenant Users` / `Platform Admins` pill counts accurate while slicing the visible page.
   - `AdminMigrationsTab.vue` needs `migrations.fleetSummary` (`total`, `upToDate`, `pending`, `error`) + `migrations.tenants` array to keep pill counts accurate while slicing the visible page.
5. **Per-view error refs** (or propagated fetch error state) so each tab/drawer can render its inline retry `UAlert` cleanly without wiping prior rows.

---

### Decisions for owner
- **None** (page sizes, defaults, and filter options are already specified in §2).

## 3. Technical design (Architect)

### Data
- **No Drizzle schema migrations needed.** All Control DB (`server/db/schema/control.ts`) and Tenant DB (`server/db/schema/tenant.ts` → `core/db/schema`) tables and indexes already exist:
  - Control DB: `admin_audit_logs` (`admin_audit_logs_created_at_idx`, `admin_audit_logs_operator_idx`), `tenants` (`id` PK), `memberships` (`memberships_user_id_key`), `invite_codes` (`invite_codes_status_idx`, `invite_codes_created_at_idx`).
  - Tenant DB: `change_log` (`version` PK), `sync_rejections` (`rejected_at`, `resolved_at`, `id`).
- **Deterministic `ORDER BY` clauses** (required so rows never skip or duplicate across pages when timestamps collide):
  - `admin_audit_logs`: `ORDER BY created_at DESC, id ASC`
  - `tenants` (list & telemetry): `ORDER BY created_at DESC, id ASC`
  - `tenants` (farm picker options): `ORDER BY name ASC, id ASC`
  - `invite_codes`: `ORDER BY created_at DESC, id ASC`
  - `change_log`: `ORDER BY version DESC` (monotonic unique `version`)
  - `sync_rejections`: `ORDER BY rejected_at DESC, id ASC`
- **Query fixes:**
  - `server/repositories/admin-audit.ts`: Replace `controlDb.select({ id }).from(controlSchema.adminAuditLogs)` with `SELECT COUNT(*)` (`count()`) using the **same** `where` predicate as the paged query, so `total` reflects `query`.
  - `server/repositories/admin-tenants.ts`: Move `tier` and `search` (`name` / `id` `LIKE`) filtering, `ORDER BY`, `LIMIT`, and `OFFSET` into SQL on `controlSchema.tenants`, run a matching `COUNT(*)` query for `total`, and query `controlSchema.memberships` only for the returned page's `tenantIds` (`inArray`).
  - `server/repositories/invite-codes.ts`: Add optional `status` (`all | active | redeemed | revoked`) `WHERE` clause, `LIMIT`/`OFFSET`, and matching `COUNT(*)` query.
  - `server/repositories/admin-sync.ts`:
    - `getFleetSyncTelemetry`: Paginate `controlSchema.tenants` in SQL (`LIMIT`/`OFFSET` + `COUNT(*)`) **before** calling `mapWithConcurrency(pageTenants, 5, ...)`.
    - `getTenantSyncIssues`: Replace hardcoded `LIMIT 50` with `LIMIT ? OFFSET ?` and add `SELECT COUNT(*) as c FROM sync_rejections WHERE resolved_at IS NULL`.

---

### Server API
All routes are wrapped in `defineAdminHandler` (`server/utils/handlers.ts`) and validate query params with Zod (`apiError(400, 'validation_failed', zodFields(...))`). No route accepts `tenant_id` in the body; tenant-scoped sync routes read `[id]` from the URL param and resolve `dbUrl` from Control DB.

1. **`GET /api/admin/audit-logs`** (`server/api/admin/audit-logs.get.ts`, `server/repositories/admin-audit.ts`) — *existing, fix `total` + clamp*
   - Query Zod:
     ```ts
     const auditLogsQuerySchema = z.object({
       page: z.coerce.number().int().min(1).default(1),
       limit: z.coerce.number().int().min(1).max(100).default(50),
       query: z.string().trim().optional(),
     })
     ```
   - Response (`AdminAuditLogsResponse`): `{ logs: AdminAuditLogItem[], total: number, page: number, limit: number }`

2. **`GET /api/admin/tenants`** (`server/api/admin/tenants/index.get.ts`, `server/repositories/admin-tenants.ts`)
   - Query Zod:
     ```ts
     const tenantsQuerySchema = z.object({
       page: z.coerce.number().int().min(1).default(1),
       limit: z.coerce.number().int().min(1).max(100).default(20),
       search: z.string().trim().optional(),
       tier: z.enum(['all', 'free', 'premium']).default('all'),
     })
     ```
   - Response (`AdminTenantsResponse`): `{ tenants: AdminTenantItem[], total: number, page: number, limit: number }`

3. **`GET /api/admin/tenants/options`** (`server/api/admin/tenants/options.get.ts`, `server/repositories/admin-tenants.ts`) — *new lightweight farm picker*
   - Query: none. Selects only `id` and `name` from `controlSchema.tenants` ordered by `name ASC, id ASC`.
   - Response (`AdminTenantOptionsResponse`): `{ options: Array<{ id: string, name: string }> }`

4. **`GET /api/admin/invite-codes`** (`server/api/admin/invite-codes/index.get.ts`, `server/repositories/invite-codes.ts`)
   - Query Zod:
     ```ts
     const inviteCodesQuerySchema = z.object({
       page: z.coerce.number().int().min(1).default(1),
       limit: z.coerce.number().int().min(1).max(100).default(10),
       status: z.enum(['all', 'active', 'redeemed', 'revoked']).default('all'),
     })
     ```
   - Response (`AdminInviteCodesResponse`): `{ inviteCodes: AdminInviteCodeItem[], total: number, page: number, limit: number }`

5. **`GET /api/admin/sync/telemetry`** (`server/api/admin/sync/telemetry.get.ts`, `server/repositories/admin-sync.ts`)
   - Query Zod:
     ```ts
     const syncTelemetryQuerySchema = z.object({
       page: z.coerce.number().int().min(1).default(1),
       limit: z.coerce.number().int().min(1).max(100).default(20),
     })
     ```
   - Response (`AdminSyncTelemetryResponse`): `{ telemetry: AdminSyncTelemetryItem[], total: number, page: number, limit: number }`

6. **`GET /api/admin/sync/tenants/[id]/change-log`** (`server/api/admin/sync/tenants/[id]/change-log.get.ts`) — *existing, already paginated*
   - Query Zod: `page` (default `1`), `limit` (`1..200`, default `50`), `entityType` (optional), `deviceId` (optional).
   - Response (`AdminChangeLogResponse`): `{ changes: AdminChangeLogItem[], total: number, page: number, limit: number }`

7. **`GET /api/admin/sync/tenants/[id]/issues`** (`server/api/admin/sync/tenants/[id]/issues.get.ts`, `server/repositories/admin-sync.ts`)
   - Query Zod:
     ```ts
     const syncIssuesQuerySchema = z.object({
       page: z.coerce.number().int().min(1).default(1),
       limit: z.coerce.number().int().min(1).max(100).default(20),
     })
     ```
   - Response (`AdminSyncIssuesResponse`): `{ issues: AdminSyncIssueItem[], total: number, page: number, limit: number }`

---

### Frontend

#### 1. Shared component: `app/components/admin/AdminTablePagination.vue`
- **Props:**
  - `page: number` (supports `v-model:page`)
  - `limit: number` (supports `v-model:limit`)
  - `total: number`
  - `pageSizeOptions?: number[]` (default `[10, 20, 50]`)
  - `showPageSize?: boolean` (default `true`)
  - `loading?: boolean` (default `false`)
  - `compact?: boolean` (default `false`; uses `sibling-count="0"` for narrow drawers/modals)
- **Emits:** `update:page(value: number)`, `update:limit(value: number)`
- **Slots:** optional `#prefix` (left of range copy if needed)
- **Nuxt UI v4 & layout behavior:**
  - Hidden completely (`v-if="total > 0"`) when `total === 0` (never renders `"Showing 1–0 of 0"`).
  - Range copy: `Showing {{ start }}–{{ end }} of {{ total }}` (`start = (page - 1) * limit + 1`, `end = Math.min(page * limit, total)`).
  - `USelect` for `Rows per page` (`aria-label="Rows per page"`, `size="xs"`, `min-h-11 sm:min-h-7`, `:disabled="loading"`); changing size emits `update:limit` and resets `page` to `1`.
  - `UPagination` (`v-if="total > limit"`, `v-model:page`, `:total="total"`, `:items-per-page="limit"`, `:sibling-count="compact ? 0 : 1"`, `show-edges`, `:disabled="loading"`, `aria-label="Pagination"`).
  - Responsive container: `flex flex-col md:flex-row items-center justify-between gap-3 md:gap-4 pt-2` with `min-h-11 min-w-11` tap targets on mobile.

#### 2. Composable: `app/composables/useAdmin.ts`
- Update `AdminTenantsResponse`, `AdminSyncTelemetryResponse`, `AdminSyncIssuesResponse` and add `AdminInviteCodesResponse`, `AdminTenantOptionsResponse`.
- Add independent pagination & error state:
  - `tenantsPage` (`1`), `tenantsLimit` (`20`), `tenantsError` (`ref<string | null>(null)`), `tenantOptions` (`useState<Array<{ id: string, name: string }>>('admin:tenantOptions', () => [])`), `tenantOptionsLoading` (`ref(false)`).
  - `inviteCodesPage` (`1`), `inviteCodesLimit` (`10`), `inviteCodesTotal` (`useState<number>('admin:inviteCodesTotal', () => 0)`), `inviteCodesStatus` (`ref<'all' | AdminInviteCodeStatus>('all')`), `inviteCodesError` (`ref<string | null>(null)`).
  - `syncTelemetryPage` (`1`), `syncTelemetryLimit` (`20`), `syncTelemetryTotal` (`useState<number>('admin:syncTelemetryTotal', () => 0)`), `syncTelemetryError` (`ref<string | null>(null)`).
  - `auditPage` (`1`), `auditLimit` (`50`), `auditError` (`ref<string | null>(null)`).
  - `usersError` (`ref<string | null>(null)`), `migrationsError` (`ref<string | null>(null)`).
- Update `fetchTenants`, `fetchInviteCodes`, `fetchSyncTelemetry`, `fetchSyncIssues`, `fetchAuditLogs` to pass `page`/`limit`/filters and populate totals without wiping prior rows on error.
- Add `fetchTenantOptions()` calling `GET /api/admin/tenants/options`.
- Update `createInviteCode()` to reset `inviteCodesPage.value = 1` and re-fetch `fetchInviteCodes()` so `total` and page 1 stay accurate.

#### 3. Per-component updates (all 8 views + `AdminUserTransferModal.vue`)
- **`AdminAuditLogsTab.vue`**: Debounced search (~250–300ms) resetting `page = 1`; `AdminTablePagination` (default `50`, options `[10, 20, 50]`); remove duplicate toolbar count span; add filter-no-match empty state + inline `UAlert` error with Retry.
- **`AdminTenantsTab.vue` (Tenants)**: Debounced search (~250–300ms) + `tier` `USelect` resetting `page = 1`; `AdminTablePagination` (default `20`, options `[10, 20, 50]`); inline `UAlert` error with Retry.
- **`AdminTenantsTab.vue` (Invite Codes)**: Status filter pills (`All`, `Active`, `Redeemed`, `Revoked`) with `aria-pressed` resetting `page = 1`; `AdminTablePagination` (default `10`, options `[10, 20, 50]`); filter-no-match empty state (`No {status} invite codes found.` + `Show All Codes`); inline `UAlert` error with Retry.
- **`AdminUserTransferModal.vue`**: Fetch `admin.fetchTenantOptions()` when opened (if empty/stale) and build `tenantOptions` from `admin.tenantOptions.value` instead of `admin.tenants.value`.
- **`AdminUsersTab.vue`**: Debounced search (~250–300ms) resetting `page = 1`; role pills (`All`, `Tenant Users`, `Platform Admins`) with `aria-pressed` using counts over full `admin.users.value` and resetting `page = 1`; client-side `paginatedUsers` slice (`page`, `limit` default `20`, options `[10, 20, 50]`); `AdminTablePagination` with `:total="displayedUsers.length"`; inline `UAlert` error with Retry.
- **`AdminSyncTelemetryTab.vue`**: Server-side `AdminTablePagination` (default `20`, options `[10, 20, 50]`); empty state + inline `UAlert` error with Retry.
- **`AdminMigrationsTab.vue`**: Status filter pills (`All`, `Up to Date`, `Pending`, `Error`) with icon/count badge and `aria-pressed` resetting `page = 1`; client-side `paginatedTenants` slice (`page`, `limit` default `20`, options `[10, 20, 50]`); `AdminTablePagination` with `:total="filteredTenants.length"`; filter-no-match empty state (`No {status} tenant databases.` + `Show All Tenants`); inline `UAlert` error with Retry.
- **`AdminSyncInspectorDrawer.vue` (Change Log + Sync Issues)**: Decouple `loadChangeLog()` and `loadIssues()` so paging one never re-fetches the other; independent `changeLogPage` (`1`), `changeLogLimit` (`50`), `changeLogTotal` (`0`), `changeLogError` and `issuesPage` (`1`), `issuesLimit` (`20`), `issuesTotal` (`0`), `issuesError`; display `Sync Issues (${issuesTotal})` in tab badge; render `AdminTablePagination` with `compact` below each stream; `entityFilter` change resets `changeLogPage = 1` and calls `loadChangeLog()` only.

---

### Invariants at risk
- **Admin auth (`defineAdminHandler`)**: All new/modified routes (`GET /api/admin/tenants/options`, `tenants`, `invite-codes`, `audit-logs`, `sync/telemetry`, `sync/tenants/[id]/issues`) remain gated by `defineAdminHandler`.
- **Tenant isolation**: Control DB queries never leak tenant DB rows; tenant-scoped sync queries (`change_log`, `sync_rejections`, `getFleetSyncTelemetry`) resolve `dbUrl` from Control DB `tenants.id` and never accept `tenant_id` from request payloads.
- **No PII in logs or URLs**: `admin-sync.ts` continues running `scrubPii` on `change_log.data`; repository functions never log raw error objects, search terms, or user emails.
- **Deterministic ordering**: Every paginated SQL query uses a unique tie-breaker (`created_at DESC, id ASC`, `rejected_at DESC, id ASC`, `version DESC`) so rows do not shift across pages.
- **Serverless timeout protection**: `GET /api/admin/sync/telemetry` paginates `controlSchema.tenants` in SQL *before* `mapWithConcurrency(..., 5, ...)` so each invocation probes at most `limit` tenant DBs.

---

### Tasks

#### Phase 1 — Quick wins + shared component
- [ ] **[BE]** Fix `listAdminAuditLogs` in `server/repositories/admin-audit.ts` to apply the `query` `where` predicate to `COUNT(*)`, add `id ASC` tie-breaker to `ORDER BY`, and align `limit` clamping (`1..100`) with `server/api/admin/audit-logs.get.ts`.
- [ ] **[BE]** Add `page`/`limit` Zod validation to `server/api/admin/sync/tenants/[id]/issues.get.ts` and update `getTenantSyncIssues` in `server/repositories/admin-sync.ts` to paginate (`LIMIT`/`OFFSET`, `ORDER BY rejected_at DESC, id ASC`) and return `{ issues, total, page, limit }`.
- [ ] **[FE]** Create `app/components/admin/AdminTablePagination.vue` using Nuxt UI v4 `UPagination` + `USelect`, range copy, empty/single-page hiding, loading dimming/disabled state, `compact` mode, and ≥44px mobile tap targets.
- [ ] **[FE]** Update `app/composables/useAdmin.ts` with pagination/error refs and updated `fetchAuditLogs`, `fetchSyncIssues`, `fetchUsers`, `fetchMigrations`.
- [ ] **[FE]** Wire `AdminTablePagination.vue`, debounced search, empty/error states into `AdminAuditLogsTab.vue`.
- [ ] **[FE]** Wire client-side pagination, status/role pills, debounced search, and error states into `AdminUsersTab.vue` and `AdminMigrationsTab.vue`.
- [ ] **[FE]** Decouple `loadChangeLog` / `loadIssues` and wire `AdminTablePagination` (`compact`) + error states into `AdminSyncInspectorDrawer.vue`.

#### Phase 2 — Control DB & tenant fan-out server pagination
- [ ] **[BE]** Add Zod query schema to `server/api/admin/tenants/index.get.ts` and move `search`/`tier` filtering, `ORDER BY created_at DESC, id ASC`, `LIMIT`/`OFFSET`, `COUNT(*)`, and page-scoped membership counts into SQL in `server/repositories/admin-tenants.ts`.
- [ ] **[BE]** Add `GET /api/admin/tenants/options` (`server/api/admin/tenants/options.get.ts` + `listAdminTenantOptions` in `server/repositories/admin-tenants.ts`) returning `{ options: Array<{ id, name }> }` ordered by `name ASC, id ASC`.
- [ ] **[BE]** Add Zod query schema (`page`, `limit`, `status`) to `server/api/admin/invite-codes/index.get.ts` and update `listInviteCodes` in `server/repositories/invite-codes.ts` with SQL `status` filter, `ORDER BY created_at DESC, id ASC`, `LIMIT`/`OFFSET`, and `COUNT(*)`.
- [ ] **[BE]** Add Zod query schema (`page`, `limit`) to `server/api/admin/sync/telemetry.get.ts` and update `getFleetSyncTelemetry` in `server/repositories/admin-sync.ts` to paginate `controlSchema.tenants` in SQL *before* `mapWithConcurrency(..., 5, ...)`.
- [ ] **[FE]** Update `app/composables/useAdmin.ts` with `fetchTenants`, `fetchTenantOptions`, `fetchInviteCodes`, `createInviteCode` (reset to page 1 + re-fetch), and `fetchSyncTelemetry`.
- [ ] **[FE]** Wire server pagination, debounced search, invite status pills, and error/empty states into `AdminTenantsTab.vue` and `AdminSyncTelemetryTab.vue`.
- [ ] **[FE]** Update `AdminUserTransferModal.vue` to load farms from `admin.fetchTenantOptions()` instead of `admin.tenants.value`.

#### Tests & Storybook
- [ ] **[FE]** Add Storybook stories for `AdminTablePagination.vue` (default, single-page, hidden when `total === 0`, loading, compact/mobile) and update stories for modified admin components.
- [ ] **[BE]** Add Vitest unit tests covering `listAdminAuditLogs` filtered `COUNT(*)`, `listAdminTenants` SQL pagination/options, `listInviteCodes` status pagination, `getFleetSyncTelemetry` pre-fan-out pagination, and `getTenantSyncIssues` pagination.
- [ ] **[FE]** Add Vitest unit tests for `AdminTablePagination.vue` (range math, hiding rules, emits) and client-side pagination/filter slicing in `AdminUsersTab.vue` and `AdminMigrationsTab.vue`.

---

### Decisions
- **Dedicated `GET /api/admin/tenants/options` endpoint vs. `limit=500` on `GET /api/admin/tenants`:** Chose a dedicated `/options` endpoint returning only `{ id, name }`. `GET /api/admin/tenants` also queries `memberships` and returns full DB/tier metadata, which `AdminUserTransferModal.vue` does not need; keeping `/options` separate avoids over-fetching and decouples modal loading from table state.
- **Keep `Users` and `Fleet Migrations` client-side paginated:** Firebase `listUsers(1000)` does not support arbitrary offset/search in SQL, and `migrations` probes all tenant DBs once to compute `fleetSummary` counts. Client-side slicing preserves accurate pill counts with zero extra network/fan-out cost.

## 4. Implementation notes (Devs)
- **[BE]**
  - `server/repositories/admin-audit.ts` & `server/api/admin/audit-logs.get.ts`: Applied `query` `where` predicate to `SELECT COUNT(*)` (`count()`), added `asc(id)` tie-breaker to `ORDER BY`, aligned `limit` max to `100`.
  - `server/repositories/admin-sync.ts` & `server/api/admin/sync/tenants/[id]/issues.get.ts` & `server/api/admin/sync/telemetry.get.ts`: Added Zod query validation (`page`/`limit`), paginated `getTenantSyncIssues` with `LIMIT`/`OFFSET` + `COUNT(*)`, and paginated `controlSchema.tenants` in SQL before `mapWithConcurrency(pageTenants, 5, ...)` in `getFleetSyncTelemetry`.
  - `server/repositories/admin-tenants.ts` & `server/api/admin/tenants/index.get.ts` & `server/api/admin/tenants/options.get.ts`: Moved `tier`/`search` filtering, `ORDER BY created_at DESC, id ASC`, `LIMIT`/`OFFSET`, `COUNT(*)`, and page-scoped `memberships` counts (`inArray` + `groupBy`) into SQL; added lightweight `/api/admin/tenants/options` endpoint.
  - `server/repositories/invite-codes.ts` & `server/api/admin/invite-codes/index.get.ts`: Added Zod query schema (`page`, `limit`, `status`) and SQL `status` filter, `ORDER BY created_at DESC, id ASC`, `LIMIT`/`OFFSET`, and `COUNT(*)`.
  - Tests: Added `tests/unit/admin-repo-pagination.spec.ts` (backend pagination tests) and updated `tests/unit/admin-repo.spec.ts` and `tests/unit/invite-codes.spec.ts`.
- **[FE]**
  - `app/utils/admin-pagination.ts`: Added `computePaginationRange`, `paginateSlice`, `filterAdminUsers`, `filterAdminMigrationTenants`.
  - `app/components/admin/AdminTablePagination.vue`: Built shared pagination bar using Nuxt UI v4 `UPagination` + `USelect` (`Rows per page`), `"Showing X–Y of Z"`, empty/single-page hiding, `loading` disabled state, `compact` mode, and `min-h-11` mobile tap targets.
  - `app/composables/useAdmin.ts`: Added independent pagination/error refs and updated `fetchTenants`, `fetchTenantOptions`, `fetchInviteCodes`, `createInviteCode` (reset to page 1 + re-fetch), `fetchSyncTelemetry`, `fetchSyncIssues`, `fetchAuditLogs`, `fetchUsers`, `fetchMigrations`.
  - Updated `AdminAuditLogsTab.vue`, `AdminUsersTab.vue`, `AdminMigrationsTab.vue`, `AdminSyncInspectorDrawer.vue`, `AdminTenantsTab.vue`, `AdminSyncTelemetryTab.vue`, and `AdminUserTransferModal.vue`.
  - Storybook & Tests: Added `app/components/admin/AdminTablePagination.stories.ts`, updated `.storybook/story-helpers.ts`, `AdminAuditLogsTab.stories.ts`, `AdminTenantsTab.stories.ts`, and added frontend pagination/filter unit tests in `tests/unit/admin-pagination.spec.ts`.

## 5. QA report (QA)
**Verdict:** PASS

All 8 paginated views, `AdminTablePagination.vue`, `AdminUserTransferModal.vue`, and all 7 admin API endpoints/repositories implement pagination, debounced search, page resets, `defineAdminHandler` auth, tenant isolation, PII scrubbing, deterministic `ORDER BY` tie-breakers, and pre-fan-out SQL pagination. The blocking gap on backend repository pagination tests was resolved by adding `tests/unit/admin-repo-pagination.spec.ts` (7 tests).

- **AC1–AC11:** ✅ Verified across `AdminTablePagination.vue`, `app/utils/admin-pagination.ts`, `app/composables/useAdmin.ts`, `AdminAuditLogsTab.vue`, `AdminUsersTab.vue`, `AdminMigrationsTab.vue`, `AdminSyncInspectorDrawer.vue`, `AdminTenantsTab.vue`, `AdminSyncTelemetryTab.vue`, `AdminUserTransferModal.vue`, and `server/api/admin/*` + `server/repositories/*`.
- **AC12:** ✅ Storybook stories added/updated (`AdminTablePagination.stories.ts`, `AdminAuditLogsTab.stories.ts`, `AdminTenantsTab.stories.ts`, `.storybook/story-helpers.ts`); Vitest unit tests added/updated in `tests/unit/admin-pagination.spec.ts` (8 FE tests), `tests/unit/admin-repo-pagination.spec.ts` (7 BE tests), `tests/unit/admin-repo.spec.ts`, and `tests/unit/invite-codes.spec.ts`.
- **Checks run after final edit:**
  - `bun run test:unit`: **100 test files, 1315 tests passed**
  - `bun run typecheck`: **passed** (exit code 0)
  - `bun run lint`: **passed** (exit code 0)
