# Audit Remediation Backlog (Phases 2–4 + App-Wide Unhandled Exception Audit)

> **Context:** Created alongside Phase 1 of the Whole-System Security, Reliability, UI & Accessibility Audit (`2026-11-15`).  
> Phase 1 (Critical & High security, data-loss, Owner-Lock Gate, invite codes, `INVALID_REFRESH_TOKEN` guard, `NODE_ENV` helper, and sync/adapter atomicity) is implemented first. The independent follow-up tasks below are tracked here for subsequent passes.

---

## Task A — App-Wide Unhandled Exceptions Audit & Global Guards

> **Priority:** High (Stability & Offline UX)

### Scope & Goals
Audit every async boundary on client and server so no unhandled promise rejection or uncaught runtime error silently stalls a screen or traps users in an unrecoverable `error.vue` loop:

- [ ] **Client global handlers:** Add a client Nuxt plugin (`app.vueApp.config.errorHandler`, `nuxtApp.hook('app:error', ...)`, and `window.addEventListener('unhandledrejection', ...)`) that logs safe, PII-free error codes, classifies transient network vs. terminal auth/worker errors, and prevents silent hangs.
- [ ] **Route middlewares & plugins:** Audit `app/middleware/*.ts` and `app/plugins/*.ts` to ensure every external/SDK/worker `await` handles failure deterministically instead of throwing raw exceptions into `error.vue`.
- [ ] **Composables & data loaders:** Audit `useFarm`, `useProductionDays`, `useProductionDay`, `useInventory`, `useOnHand`, `useOrders`, `useSales`, `useClients`, `useInvoice`, and mutation composables (`use*Mutations.ts`) for uncaught `await` calls, `.catch(() => {})` error swallowing that leaves UI in misleading empty/loading states, and clean error/retry exposure.
- [ ] **UI event handlers & modals:** Audit all `@submit.prevent` / `@click` handlers across `app/pages/` and `app/components/` (especially `UpgradeModal.vue`, `SyncConflictsModal.vue`, `SaleForm.vue`, `OrderForm.vue`, `ProductionForm.vue`, `settings.vue`, and `components/admin/*`) so every async user action uses `try / catch / finally`, restores loading flags, and surfaces accessible feedback (`UAlert` / `UToast`).
- [ ] **OPFS worker RPC:** Audit `app/local/client.ts` and `app/local/worker.ts` for uncaught worker `onerror`, `messageerror`, and hung RPC promises (add timeouts / clean error propagation).
- [ ] **Regression tests:** Add Vitest specs covering middleware rejection recovery, global error boundary routing, and UI mutation error-state recovery.

---

## Phase 2 — High-Severity UI & Accessibility Fixes (WCAG 2.1 AA)

- [ ] **Form Contrast & ARIA Radiogroup (`SaleForm.vue`, `OrderForm.vue`):**
  - Replace low-contrast `<legend class="text-slate-300">` with `text-highlighted`.
  - Fix `SaleForm.vue:507-534` sale-type selector ARIA mismatch: use `role="radio"` + `:aria-checked` inside `role="radiogroup"` (matching `OrderStatusControl.vue`) with roving tabindex / arrow key support.
- [ ] **Modal Accessibility (`UpgradeModal.vue`, `SyncConflictsModal.vue`, `ConfirmReplaceLocalDialog.vue`):**
  - Add accessible `:title` and `:description` props on `<UModal>`.
  - Add `aria-label="Close"` and `size-11 lg:size-9` (`≥44×44px` mobile touch target) on `UpgradeModal` close button.
  - Migrate plain `<label>` elements in `UpgradeModal.vue` to `<UFormField>` so inputs have programmatic `for`/`id` and `aria-describedby` error bindings.
- [ ] **Semantic Landmarks & Headings (`auth.vue`, `default.vue`, `error.vue`, `pages/index.vue`):**
  - Add semantic `<main>` landmark across `app/layouts/auth.vue`, `app/layouts/default.vue`, `app/pages/index.vue`, and `app/error.vue`.
  - Ensure `app/error.vue` renders a proper `<h1>` heading instead of skipping heading hierarchy.
- [ ] **Dashboard Error/Retry vs. Empty State (`app/pages/farm/index.vue`):**
  - Catch initial load errors in `loadAll()` and display an explicit error/retry state instead of falsely showing the empty-farm welcome card.
  - Add `sr-only` text (`Delivery` / `On-site`) alongside recent sale status color dots.
- [ ] **Destructive Import Confirmation (`app/pages/farm/settings.vue`):**
  - Require an explicit `UModal` confirmation dialog before `importFarmSnapshotFromJson` overwrites the local OPFS database.
- [ ] **Admin Keyboard & Tab Semantics (`AdminTenantsTab.vue`, `AdminSyncTelemetryTab.vue`, `AdminNavShell.vue`):**
  - Replace clickable `<tr>` / card `<div>` handlers with stretched semantic `<button>` elements (or explicit action buttons) for keyboard/screen-reader accessibility.
  - Add `role="tablist"`, `role="tab"`, and `:aria-selected` to `AdminNavShell.vue` tab navigation.

---

## Phase 3 — Medium Security, Schema Alignment, Performance & UI/A11y Polish

### 3.1 Security & Privacy Hardening
- [ ] **`app/pages/admin/login.vue`:** Sanitize `route.query.redirect` with `safeReturnTo` restricted strictly to `/admin*` paths.
- [ ] **`app/local/export.ts`:** Neutralize CSV formula injection by prefixing `'`, e.g., when cell values start with `=`, `+`, `-`, `@`, `\t`, or `\r`.
- [ ] **`nuxt.config.ts` & `vercel.json`:** Tighten `script-src` CSP (remove `'unsafe-inline'` via nonce/hash where feasible), mirror all security headers in `vercel.json`, restrict `Cross-Origin-Resource-Policy` to `same-origin`, and gate or remove `RAW_QUERY` IPC in `app/local/worker.ts` in production.
- [ ] **`server/api/admin/**` & `server/repositories/admin-*`:** Add Zod UUID/UID validation on route/query parameters and scrub raw error messages from `testDatabasePing`, `admin-tenants.ts`, and `run-single.post.ts`.
- [ ] **`app/composables/useAuthActions.ts`:** Handle deferred `HttpOnly` `__session` cookie cleanup if `signOut()` occurs while offline and the user comes back online later.

### 3.2 Schema Alignment & Performance
- [ ] **Schema alignment:** Unify `sync_state.owner_uid`, `sync_rejections` column names/nullability, and `farm_settings` defaults across `core/db/schema.ts`, `server/db/turso.ts`, `app/local/worker.ts`, and `app/local/sync-helpers.ts`.
- [ ] **Query & Connection Optimization:**
  - Replace full-table scans and N+1 `list_sales` child-line hydration in `server/db/adapter.ts` with SQL-level filtering, pagination, and batched child lookups (`inArray`).
  - Bound `tenantDbPool` / `tenantLibsqlPool` in `server/db/turso.ts` with LRU eviction and close evicted clients cleanly; ensure `ensureControlDbBootstrapped()` is awaited safely rather than fire-and-forget.
- [ ] **Client Performance & Lifecycle:**
  - Centralize `lastRemoteUpdateAt` watchers once per session instead of spawning per-composable watchers.
  - Lazy-load `chart.js` / `DashboardProductionTrend` components so non-dashboard routes don't pay the bundle cost upfront.
  - Add `SyncEngine.destroy()` cleanup on sign-out / teardown, and add `catch` error handling in `SyncConflictsModal.handleRetryAll()`.

### 3.3 UI & Accessibility Polish
- [ ] Fix light-mode text/fill contrast in `app/utils/size-colors.ts`, `app/components/DashboardProductionTrend.vue`, and admin status badges.
- [ ] Upgrade interactive touch targets to `min-h-11` (`44px`) on `ProductionDayCard` overflow menu (`⋮`), `SaleLineCard` price input, `SyncStatusPill`, `settings.vue` action buttons, `welcome.vue` presets, `UpgradeModal` mode toggle, and admin copy/action buttons (with explicit `aria-label`s).
- [ ] Fix `< 356px` mobile overflow from `grid-cols-[142px_142px]` in `SaleLineCard.vue` and `ProductionForm.vue`.
- [ ] Add visible `Trays` / `Loose` labels to Rejects inputs in `ProductionForm.vue`.
- [ ] Add `prefers-reduced-motion` guards for animations (`production.vue`, `spa-loading-template.html`, pulsing status icons).
- [ ] Add keyboard scrubbing (`ArrowLeft`/`ArrowRight`/`Home`/`End`) + `aria-live` readout to `DashboardProductionTrend.vue`.
- [ ] Bind `<USwitch :label>` / `aria-label` cleanly in `SalesToolbar.vue`.
- [ ] Replace native browser `confirm()` calls in admin components with accessible `<UModal>` confirmations, migrate plain admin `<label>`s to `<UFormField>`, add proper error/empty states to admin tabs/drawers, fix `SaleDetail.vue` invoice link (`/farm/sales/${sale.id}/invoice`), and replace `bg-card` in `welcome.vue` with `bg-default`.

---

## Phase 4 — Dependency Upgrades (`bun audit`), Modularity & CI/Test Hardening

- [ ] **Dependencies (`bun audit`):**
  - Upgrade `zod` (`>=4.6.6`), `nuxt` (`>=4.6.2`), and resolve patched transitive advisories (e.g. `undici`, `@grpc/grpc-js`, `simple-git` override where applicable) via `bun update` and `package.json` `overrides`, then verify `bun audit`, `bun run test:unit`, `bun run build`, and `bun run check:build`.
- [ ] **Code Modularity:**
  - Split `server/db/adapter.ts` and `app/local/worker.ts` by domain (`production`, `sizes`, `clients`, `sales`, `orders`, `sync`).
  - Unify `createTenantTursoDatabase` into `server/services/turso-platform.ts` for both `provision.ts` and `cli/provision.ts`.
  - Deduplicate `server/repositories/sales.ts` shared logic into `core/repositories/sales.ts`.
- [ ] **Testing & CI Hardening:**
  - Add real local `@libsql/client` CRUD & adapter integration tests covering `production`, `sizes`, `clients`, `sales`, `orders`, `inventory`, `sync_push`, and `sync_snapshot`.
  - Expand `scripts/check-build-secrets.mjs` to scan for Turso token prefixes (`eyJ...` / JWT tokens) and `"private_key"` JSON fragments in client output.
  - Add a Playwright E2E job (`bun run test:e2e`) to `.github/workflows/ci.yml` covering mobile (`375px`), desktop, and automated accessibility checks.
