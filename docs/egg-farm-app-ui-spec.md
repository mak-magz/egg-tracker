# Egg Farm Tracker (`Tamago`) — UI Specification

> Companion to `egg-farm-app-architecture-spec.md` and `GEMINI.md`, and synchronized with built features `00`–`13`.
> Visual source of truth: `docs/design/source/template.html`, `app/app.config.ts`, `app/assets/css/main.css`, and `.agents/skills/tamago-design-system/SKILL.md`.
> **Implementation stack: Nuxt 4 + Nuxt UI v4 + Tailwind CSS v4** (see §13–15).

---

## 0. Guiding UI Principles

Derived from the product context (single owner-operator on the farm + internal platform operator on `/admin`):

1. **Single-user, single-farm feel on `/farm/*`.** Farm screens are used by one non-technical owner. No role management, user-switching UI, or team collaboration surfaces inside the farm app.
2. **Data entry is the hot path.** Production, orders, and sales get logged daily — often one-handed on a phone in a sunlit barn. Entry must be fast, minimal taps, smartly defaulted, and forgiving.
3. **Responsive across mobile + desktop.** Farm entry screens are mobile-first (`~375px`); dashboards, lists, and the Platform Admin Console (`/admin`) scale cleanly to desktop tables and drawers.
4. **Trays for humans, eggs under the hood.** Quantities are entered and displayed as **trays + loose** (two fields) via `shared/utils/quantity.ts` using per-tenant `eggs_per_tray` (default `30`, never hardcoded), while the wire and database store integer egg counts.
5. **Show, don't make them calculate.** On-hand inventory, order progress, line totals, and "owed on open orders" are computed automatically.
6. **Forgiving over strict.** Easy to edit entries; confirm only when unsaved input would be discarded or an irreversible/high-impact change occurs.

---

## 1. Global Layout, Surfaces & Navigation

### Route surfaces (`app/pages/`)
- **Farm App (`/farm/*`):** Offline-first SPA backed by local SQLite WASM in OPFS (`app/local/worker.ts`) with background Turso cloud sync.
- **Public & Auth (`/`, `/login`, `/welcome`, `/no-farm`, `/forgot-password`, `/auth/reset`):** Marketing landing page (`/`), Firebase Auth flows (`layouts/auth.vue`), and farm onboarding (`/welcome`).
- **Printable Invoice (`/farm/sales/[id]/invoice`):** Print-clean layout (`layouts/invoice.vue`, `@page { margin: 15mm }`).
- **Platform Admin Console (`/admin`, `/admin/login`):** Online control-plane UI (`AdminNavShell.vue`) for managing tenants, users, invites, audit logs, sync telemetry, and fleet migrations.

### Farm App primary navigation destinations (6, `app/utils/nav.ts`)
1. **Dashboard** (`/farm`, mobile tab label `Home`) — overview cards, today's collection, owed on open orders, recent sales, and 7-day production trend (`DashboardProductionTrend.vue`).
2. **Production** (`/farm/production`) — log & view daily egg collection and unsized rejects by farm size.
3. **Orders** (`/farm/orders`) — manage customer delivery intent, order lifecycle statuses, and fulfillment deliveries.
4. **Sales** (`/farm/sales`) — completed deliveries and on-site sales (header + 1–20 size lines), print invoice, and voiding.
5. **Inventory** (`/farm/inventory`) — computed sellable stock on hand by size + informational `Owed on open orders`.
6. **Clients** (`/farm/clients`) — customer directory, default per-tray pricing, and active/inactive archiving.

> **Responsive shell (`app/layouts/default.vue`):**
> - **Desktop (`≥ 1024px`, `lg`):** Persistent 224px left sidebar (collapsible to 64px rail) with all 6 destinations + `Settings` (`/farm/settings`), `SyncStatusPill`, and account footer. Header shows `AppLogo`, `Tamago`, and environment badge (`dev` in development, `farm` in production).
> - **Tablet (`768–1023px`, `md`):** Same sidebar collapsed to the 64px icon rail by default (`≥ 44px` targets).
> - **Mobile (`< 768px`):** Bottom tab bar (`AppBottomTabs.vue`) with 4 quick tabs (`Home`, `Production`, `Orders`, `Sales`) + **More** sheet (`AppMoreSheet.vue`) for `Inventory`, `Clients`, and `Settings`.

### Persistent actions & top bar
- **Primary `＋` action (`usePrimaryAction`):** Prominent button in the desktop top bar; floating action button (FAB) bottom-right above the mobile tab bar, context-aware to the current screen.
- **Top bar contents:** Current screen title + client-only local date/context subtitle (`formatTodaySubtitle` — never server UTC), `SyncStatusPill.vue`, contextual primary action, and `AppAccountMenu.vue`.

---

## 2. Screen: Auth & Onboarding (`/login`, `/welcome`, `/forgot-password`, `/auth/reset`)

**Purpose:** Sign in via **Firebase Auth** (`nuxt-vuefire`), reset passwords, and onboard newly invited or provisioned farm owners.

**Layout (`layouts/auth.vue`, `AuthCard.vue`):** Centered `rounded-2xl` card on both mobile and desktop:
- `AppLogo` + `Tamago` wordmark.
- Email + `PasswordInput.vue` (with show/hide toggle) and inline `AuthBanner.vue` for human-readable Firebase error mapping (`app/utils/auth-errors.ts`).
- Primary `Sign in` button (`size="xl"`, 44px height) and `Forgot password?` link (`/forgot-password` → `/auth/reset`).
- Authenticated users without a farm land on `/welcome` (invite redemption / farm setup) or `/no-farm`. Platform admins sign in via `/admin/login`.

---

## 3. Screen: Dashboard (`/farm`)

**Purpose:** Daily at-a-glance status when the owner opens the app.

**Layout:** Responsive card grid (2–3 columns on desktop, single priority-ordered stack on mobile):
1. **Today's production** — total good eggs collected today in `trays + loose`, with per-size breakdown.
2. **Current inventory (on-hand)** — total sellable stock on hand (`produced − non-voided sold`), broken down by active size.
3. **Owed on open orders** — count and summary of open orders (`requested`, `confirmed`, `ready`, `partially_fulfilled`). Tapping navigates to `/farm/orders`.
4. **Recent sales** — latest non-voided sales (date, sale number, client or `On-site`, trays, formatted total). Tap → `/farm/sales`.
5. **7-day production trend (`DashboardProductionTrend.vue`)** — visual daily series by size (`colorSlot`) and rejects (`text-error`), powered by Feature 09 chart integration.

*(Hen counts and lay-rate metrics are not in v1.)*

**Empty state:** Friendly prompt to log the first day's production with a primary CTA opening `ProductionFormOverlay`.

---

## 4. Screen: Production (`/farm/production`)

> Detailed UX & technical spec: `docs/features/01-production-logging.md` and `docs/features/09-chart-library-integration.md`.

### 4a. Production history & trend
- **Trend chart (`ProductionTrendChart.vue`):** Date-range toggleable production chart using stable per-size `colorSlot` colors (`app/utils/size-colors.ts`) and red (`text-error`) for rejects.
- **Day cards (`ProductionDayCard.vue`):** Reverse-chronological cards grouped by `produced_on` date, summarizing total good trays + loose by size and total unsized rejects, with `Edit` and `Delete` (`ProductionDeleteDialog.vue`) actions and date/size filters (`ProductionFilters.vue`).

### 4b. Log / edit production (`ProductionFormOverlay.vue`, `sheetUi(520)`)
- **Date:** Defaults to device-local *today*; editable for back-entry (logging an existing date adds to/edits that day's quantities).
- **Multi-size entry in one submit (`ProductionForm.vue`):**
  - One row per active farm **size** (ordered per `sizes`, seeded Small / Medium / Large / Jumbo) using the two-field **Trays + Loose** `QuantityInput.vue`.
  - One separate **Rejects** input (`quality = 'reject'`, `size_id = null`).
- **Validation & post-save:** Non-negative integers, at least one non-zero entry (`useSubmitValidation`). Saves immediately to local OPFS SQLite, shows a summary toast, and updates the day card list in place.

---

## 5. Screen: Orders (`/farm/orders`) & Screen: Sales (`/farm/sales`)

> Detailed UX & technical specs: `docs/features/04-sales.md`, `docs/features/05-orders.md`, and `docs/features/07-invoice.md`.

### 5a. Orders (`/farm/orders` — intent to deliver)
- **Model:** Header (`orders`, sequential order number, **required** `client_id`, optional `wanted_by` date, notes) + 1–20 unique-size `order_lines` with frozen `price_per_tray`. **Orders never deduct inventory.**
- **Lifecycle (`OrderStatusBadge.vue`, `OrderStatusControl.vue`):**
  `requested → confirmed → ready → partially_fulfilled → fulfilled`, plus `cancelled` (`CancelOrderDialog.vue`) and `Close short` (`CloseShortDialog.vue`) for partially delivered orders.
- **Delivering an order (`DeliverOrderDialog.vue`, `sheetUi(480)`):** Records actual delivered quantities (pre-filled from remaining open lines), creating a real `delivery` **Sale** linked via `sales.order_id` and advancing order progress (`OrderProgress.vue`).
- **Detail view (`OrderDetail.vue`, `detailUi()`):** Bottom sheet below `md`, 480px right slide-over at `md+`, listing line fulfillment progress and linked deliveries (`OrderDeliveriesList.vue`).

### 5b. Sales (`/farm/sales` — completed stock movement)
- **Model:** Header (`sales`, sequential sale number, `type`: `delivery` | `on_site`, sale date, `client_id` required for `delivery` / optional for `on_site`, optional `order_id`) + 1–20 unique-size `sale_lines` (`SaleLineCard.vue`) with frozen `price_per_tray` and `line_total`.
- **No status column:** Every non-voided sale has already left the farm and immediately reduces computed inventory.
- **Corrections & actions (`SaleRowMenu.vue`):**
  - `Edit` (`SaleFormOverlay.vue`, `sheetUi(640)`), with non-blocking on-hand hints (`useOnHand`) and `StockShortfallDialog.vue` confirmation when selling below zero on-hand.
  - `Print invoice` → navigates to `/farm/sales/[id]/invoice` (`InvoiceSheet.vue`).
  - `Void sale` (`SaleVoidDialog.vue`) → sets one-way `voided_at` flag (`SaleVoidedBadge.vue`). Voided sales keep their sale number forever, drop out of stock math, and are hidden by default unless toggled in `SalesToolbar.vue`.
- **Detail view (`SaleDetail.vue`, `detailUi()`):** Read-only slide-over/sheet with line breakdown, `FromOrderLink.vue` (if created from an order), and invoice/edit/void actions. Client names/phones never appear in URLs.

---

## 6. Screen: Inventory (`/farm/inventory`)

> Detailed UX & technical spec: `docs/features/06-inventory.md`.

**Purpose:** Live, read-only computed stock on hand (`good production − non-voided sales`), grouped by size.

- **Summary (`InventoryTotalCard.vue`):** Total sellable trays + loose (and egg count) on hand, plus informational **Owed on open orders** (never subtracted from on-hand; there is no "Sellable" reserved figure).
- **Per-size breakdown (`InventorySizeCard.vue`):** Cards ordered by farm size order showing on-hand trays + loose, `Owed` / `Short by` hints when open orders exceed stock, negative-stock explanatory note if sales were logged before production, and `Inactive size` badge for archived sizes that still hold non-zero stock or open order quantities.

---

## 7. Screen: Clients (`/farm/clients`) & Farm Settings (`/farm/settings`)

> Detailed UX & technical specs: `docs/features/02-farm-settings.md` and `docs/features/03-clients.md`.

### 7a. Clients (`/farm/clients`)
- Searchable list (`ClientsToolbar.vue`, `ClientsList.vue`) with `Active` / `Inactive` (`archived_at`) filter (`ClientStatusBadge.vue`).
- Add/edit via `ClientFormOverlay.vue` (`sheetUi(420)`), also reachable inline from `ClientPicker.vue` inside Order and Sale forms.
- Clients are **never deleted**; archiving hides them from new order/sale pickers while keeping past sales intact. Names are unique per farm ignoring case and spacing.

### 7b. Farm Settings (`/farm/settings`)
- Farm profile, currency (`tenants.currency`, default `PHP` / `₱`), and `eggs_per_tray` setting (`SettingsSection.vue`).
- **Egg Sizes manager (`SizesManager.vue`):** Create, rename (`SizeNameForm.vue`), reorder (`SizeRow.vue`), and archive/restore (`ArchiveSizeDialog.vue`, `ArchivedSizesCard.vue`) sizes. Sizes are never deleted, keep a stable `colorSlot`, and at least one active size is always enforced.

---

## 8. Cross-Cutting Components & Overlays

See `.agents/skills/tamago-design-system/references/component-catalog.md` for the full component inventory:
- **`QuantityInput.vue`:** Two-field **Trays + Loose** numeric entry (`inputmode="numeric"`, `size="xl"` / `≥ 44px`), backed by `shared/utils/quantity.ts`.
- **`sheetUi(420 | 480 | 520 | 640)` (`app/utils/sheet-ui.ts`):** Form `UModal` preset — keyboard-aware bottom sheet (`useSheetKeyboard`) below `md`, centered `rounded-2xl` dialog at `md+`.
- **`detailUi()` (`app/utils/sheet-ui.ts`):** Read-only detail `UModal` preset — bottom sheet below `md`, full-height `480px` right slide-over at `md+`.
- **`SizeChipPicker.vue` & `ClientPicker.vue`:** Touch-friendly size chips and searchable client selector with inline client creation.
- **`SyncStatusPill.vue` & `SyncConflictsModal.vue`:** Live offline/outbox/sync-issue indicator and conflict resolution modal.

---

## 9. Primary User Flows

- **Flow A — Log morning production:** `/farm` or `/farm/production` → `＋` → `ProductionFormOverlay` (date = today) → enter Trays + Loose per size + Rejects → Save → instant local OPFS write + toast.
- **Flow B — Capture a customer order:** `/farm/orders` → `＋` → pick client (or inline `+ New client`) → add size lines (default prices pre-filled) + optional wanted-by date → Save (`requested`). Stock untouched.
- **Flow C — Deliver an order:** `/farm/orders` → open order → `Deliver` (`DeliverOrderDialog`) → confirm/adjust delivered trays + loose → creates linked `delivery` Sale, deducts inventory, updates order status (`partially_fulfilled` or `fulfilled`).
- **Flow D — Direct sale (on-site or direct delivery):** `/farm/sales` → `＋` → choose `On-site` (client optional) or `Delivery` (client required) → enter lines → Save → deducts inventory immediately; optional `Print invoice`.
- **Flow E — Correct a mistaken sale:** `/farm/sales` → row menu → `Edit` (adjust lines/header) or `Void sale` (`SaleVoidDialog`) → restores stock while preserving audit sale number.

---

## 10. Navigation Map

```text
Public (`/`) ──► Sign in (`/login`) ──► Onboarding (`/welcome` | `/no-farm`)
                       │
                       ├──► Farm App Shell (`/farm/*`, offline-first OPFS + sync)
                       │      ├─ Dashboard (`/farm`)
                       │      ├─ Production (`/farm/production`) ──► Log/Edit Sheet (`sheetUi(520)`)
                       │      ├─ Orders (`/farm/orders`) ──► Detail (`detailUi`) / Deliver (`sheetUi(480)`) / Form
                       │      ├─ Sales (`/farm/sales`) ──► Detail (`detailUi`) / Form (`sheetUi(640)`) / Invoice (`/farm/sales/[id]/invoice`)
                       │      ├─ Inventory (`/farm/inventory`) [More tab on mobile]
                       │      ├─ Clients (`/farm/clients`) [More tab on mobile] ──► Form (`sheetUi(420)`)
                       │      └─ Settings (`/farm/settings`) [More tab / sidebar footer]
                       │
                       └──► Platform Admin Console (`/admin/login` → `/admin`, online control plane)
                              ├─ Overview · Tenants & Invites · Users · Audit Logs · Sync Telemetry · Migrations
                              └─ Tenant / Sync Inspector Drawers + `AdminTablePagination`
```

---

## 11. Responsive Behavior Summary

| Element | Desktop (`≥ 1024px`, `lg`) | Tablet (`768–1023px`, `md`) | Mobile (`< 768px`) |
|---|---|---|---|
| Farm navigation | Expanded 224px sidebar | Collapsed 64px icon rail | 4 bottom tabs + `More` sheet |
| Primary add action | Top-bar button | Top-bar button | Bottom-right FAB above tab bar |
| Create/edit forms | Centered `UModal` (`sheetUi`) | Centered `UModal` (`sheetUi`) | Keyboard-aware bottom sheet (`sheetUi`) |
| Read-only details | 480px right slide-over (`detailUi`) | 480px right slide-over (`detailUi`) | Bottom sheet (`detailUi`) |
| Lists & Admin views | Tables (`hidden md:block`) | Tables (`hidden md:block`) | Stacked cards (`md:hidden`) |

---

## 12. Explicitly Out of Scope (v1)

- Multi-user farm roles / staff permissions within a single farm (each farm has one owner in v1; multi-tenant fleet management lives strictly on `/admin`).
- Accounts receivable / payment tracking (invoices print sale snapshots; payment collection status is not tracked).
- Delivery route mapping / turn-by-turn scheduling.
- Hen counts, lay-rate percentages, feed, mortality, or flock-health logs.

---

## 13. Implementation Notes (Nuxt UI v4 + Tailwind CSS v4)

- **Use `.agents/skills/nuxt-ui/SKILL.md` and `.agents/skills/tamago-design-system/SKILL.md`** before designing or coding components. Never use Nuxt UI v3 APIs (`UFormGroup`, `UDivider`) or raw Tailwind gray classes (`text-gray-500`).
- **Theme tokens (`app/app.config.ts`, `app/assets/css/main.css`):**
  - **Brand Palette:** Golden Yolk (`primary: 'amber'` — `amber-600` light mode for barn sunlight contrast, `amber-400` dark mode) on `slate` neutrals.
  - **Typography:** `DM Sans` (`--font-sans`) with `tabular-nums` for quantities and currency.
  - **Geometry & Targets:** `--ui-radius: 0.25rem` (`rounded-2xl` cards/modals, `rounded-xl` nav/rows, `rounded-lg` inputs), `--ui-header-height: 3.5rem` (56px), `size="xl"` (`py-2.5`) / `min-h-11` for `≥ 44px` touch targets.
- **Storybook:** Every component in `app/components/**/*.vue` maintains a paired `*.stories.ts` file.

---

## 14. Initial Startup, Offline Boot & Sync UX

- **0ms Native SPA Loading Template (`app/spa-loading-template.html`):** Bound to `var(--ui-bg-muted)` (`#1d293d` dark / `#f8fafc` light) with synchronous FOUC dark-mode detection, Golden Yolk `AppLogo` pulse, and `dev`/`farm` badge while SQLite WASM boots in OPFS.
- **Route Transitions:** `<NuxtLoadingIndicator color="var(--ui-primary)" :height="3" />` in `app/app.vue`.
- **Offline-First & Multi-Device Guards (Features 08 & 12):**
  - Local reads/mutations complete offline at 0ms; `SyncStatusPill.vue` communicates `Cloud synced`, `Syncing...`, `Offline`, `{N} saved offline`, or `{N} sync issue(s)` (`SyncConflictsModal.vue`).
  - `OpfsLockOverlay.vue` prevents concurrent multi-tab corruption; `ConfirmReplaceLocalDialog.vue` protects unsynced local data before account/tenant switches.

---

## 15. Platform Admin Console (`/admin`)

> Detailed UX & technical specs: `docs/features/10-admin-dashboard-and-control-plane.md`, `docs/features/11-ssr-admin-and-farm-routing.md`, and `docs/features/13-admin-table-pagination.md`.

- **Purpose:** Internal operator console backed by online `/api/admin/*` endpoints and Control DB queries.
- **Structure (`app/pages/admin/index.vue`, `app/components/admin/*`):** `AdminNavShell.vue` with tabs for Overview, Tenants & Invite Codes, Users, Audit Logs, Sync Telemetry, and Fleet Migrations, plus `AdminTenantDrawer.vue` and `AdminSyncInspectorDrawer.vue`.
- **Table, Search & Pagination Conventions:**
  - Desktop tables (`hidden md:block`) + mobile card stacks (`md:hidden`) usable down to `~375px`.
  - Search inputs debounce `~250–300ms` and reset `page = 1` on query/filter change.
  - Shared `AdminTablePagination.vue` (`UPagination` + `Showing X–Y of Z` + `Rows per page`), hidden completely when `total === 0` (never rendering `"Showing 1–0 of 0"`).
