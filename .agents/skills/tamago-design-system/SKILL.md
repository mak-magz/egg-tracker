---
name: tamago-design-system
description: >-
  Visual design system, responsive shell, overlay patterns, offline-first states,
  and domain copy conventions for the Tamago Egg Farm Tracker. Use when designing
  screens or wireframes (§2.5), implementing Vue components or pages in app/,
  writing Storybook stories, or conducting UX reviews.
---

# Tamago Design System & UX Conventions

Authoritative UI, layout, interaction, and copy conventions for the Tamago Egg Farm Tracker (Farm SPA + Platform Admin Console).

## 1. Visual Sources of Truth (Priority Order)

1. **Live codebase (`app/`)**: `app/app.config.ts`, `app/assets/css/main.css`, `app/layouts/default.vue`, `app/utils/sheet-ui.ts`, `app/utils/size-colors.ts`, and `app/utils/nav.ts`. When specs lag behind built code, code wins.
2. **Owner's HTML design (`docs/design/source/template.html`)**: Primary visual reference for layout, spacing, cards, and copy.
   - **Never run `node docs/design/extract.mjs` over `source/`** — `source/template.html` has hand-maintained updates (Features 05–07) newer than `Tamago Egg Farm Tracker.html` (see `docs/design/README.md`).
3. **UI specification (`docs/egg-farm-app-ui-spec.md`)**: Screen purposes, flows, and shared component intent. Ignore legacy v0 mentions of Supabase Auth, root `/` farm paths, or `pending` sale statuses — defer to `GEMINI.md` and live code.

---

## 2. Brand Palette, Typography & Theme Tokens

Configured once in `app/app.config.ts` and `app/assets/css/main.css`:

- **Golden Yolk Semantic Palette**:
  - `primary`: `amber` (`amber-600` in light mode for sunlight contrast; `amber-400` in `.dark`)
  - `secondary` / `info`: `blue`
  - `success`: `emerald`
  - `warning`: `yellow`
  - `error`: `red` (`red-600` light / `red-400` dark)
  - `neutral`: `slate`
- **Semantic classes only**: Use Nuxt UI v4 semantic tokens (`text-default`, `text-highlighted`, `text-muted`, `bg-default`, `bg-elevated`, `border-muted`). Never hardcode Tailwind palette grays (`text-gray-500`, `bg-slate-900`).
- **Typography & Radii**:
  - Font: `DM Sans` (`--font-sans`, self-hosted via `@nuxt/fonts`). Use `tabular-nums` on counts, prices, and table figures.
  - Base radius: `--ui-radius: 0.25rem` → cards/dialogs `rounded-2xl` (16px), nav pills/list cards `rounded-xl` (12px), compact controls `rounded-lg` (8px).
  - Header height: `--ui-header-height: 3.5rem` (56px top bar & sidebar header).
- **Touch targets (`≥ 44px`)**:
  - `UButton` and `UInput` at `size="xl"` add `py-2.5` in `app/app.config.ts` to hit 44px height. Use `size="xl"` on farm entry forms and `min-h-11` on custom mobile interactive controls.
- **Egg Size & Reject Colors (`app/utils/size-colors.ts`)**:
  - Colors bind to a size's stable `colorSlot` (never list index, so reorders/renames preserve color): `0` blue (Small), `1` yellow (Medium), `2` green (Large), `3` slate (Jumbo), `4–9` extended palette, `10+` dashed repeat.
  - **Rejects are always red (`text-error`), and no egg size is ever red.**

---

## 3. Surfaces & Personas

| Surface | Routes (`app/pages/`) | Persona & UX Posture |
|---|---|---|
| **Farm App** | `/farm`, `/farm/production`, `/farm/orders`, `/farm/sales`, `/farm/inventory`, `/farm/clients`, `/farm/settings` | Non-technical farm owner, often one-handed on a phone (`~375px`) barnside in bright glare. Optimize for minimum taps, `inputmode="numeric"`, smart defaults (device-local today, client's usual price), and forgiving edits. |
| **Platform Admin** | `/admin`, `/admin/login` | Internal operator managing tenants, users, invites, audit logs, sync telemetry, and fleet migrations (`app/components/admin/*`). Desktop tables (`hidden md:block`) + mobile card stacks (`md:hidden`), debounced search (`~250–300ms`), `AdminTablePagination.vue`, and explicit confirmations on destructive actions. |
| **Public, Auth & Print** | `/`, `/login`, `/welcome`, `/no-farm`, `/forgot-password`, `/auth/reset`, `/farm/sales/[id]/invoice` | Auth screens use `layouts/auth.vue` (`AuthCard.vue`). Printable invoices use `layouts/invoice.vue` (`InvoiceSheet.vue`, `@page { margin: 15mm }`). |

---

## 4. Responsive Shell & Overlay Patterns

### App Shell (`app/layouts/default.vue`, `app/utils/nav.ts`)
- **Desktop (`≥ 1024px`, `lg`)**: Persistent 224px left sidebar (collapsible to 64px rail) with all 6 `APP_NAV` items (`Dashboard`, `Production`, `Orders`, `Sales`, `Inventory`, `Clients`) + `Settings`, `SyncStatusPill`, and account footer. Header shows `AppLogo`, `Tamago`, and `dev`/`farm` badge. Top-right holds the contextual primary action button (`usePrimaryAction`).
- **Tablet (`768–1023px`, `md`)**: Same sidebar collapsed to the 64px icon rail by default (44px targets).
- **Mobile (`< 768px`)**: No sidebar. Top bar shows screen title, client-only local date subtitle (`formatTodaySubtitle`), `SyncStatusPill`, and account avatar. Bottom bar (`AppBottomTabs.vue`) has 4 tabs (`Home`, `Production`, `Orders`, `Sales`) + `More` trigger (`AppMoreSheet.vue` for `Inventory`, `Clients`, `Settings`), plus a bottom-right context-aware FAB above the tab bar.

### Overlays (`app/utils/sheet-ui.ts`)
- **Create / Edit forms**: Render `UModal` with `:ui="sheetUi(width)"` (`420 | 480 | 520 | 640`) + `useSheetKeyboard`. Renders as a keyboard-aware bottom sheet (`rounded-t-2xl`, `max-h-88dvh`) below `md`, and a centered `rounded-2xl` dialog at `md+`.
- **Read-only detail views** (`SaleDetail`, `OrderDetail`): Render `UModal` with `:ui="detailUi()"`. Bottom sheet below `md`; full-height `480px` right-hand slide-over at `md+` so list scroll/filters persist underneath and client PII never enters the URL.
- **Discard & destructive confirmations**: Confirm only when unsaved input would be lost (`ConfirmDiscardDialog.vue`) or an irreversible/high-impact domain change occurs (`SaleVoidDialog.vue`, `ProductionDeleteDialog.vue`, `CancelOrderDialog.vue`, `StockShortfallDialog.vue`).

### Interactive Cards (`app/pages/farm/index.vue`, `InventorySizeCard.vue`)
- **Clickable KPI / summary cards**: Render as `<NuxtLink>` or `<button type="button">` (`w-full text-left`) with `rounded-2xl bg-default border border-default/70 hover:border-primary/40 shadow-xs hover:shadow-md transition-all duration-200` and a `primary` focus ring (`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`).
- **Action cues**: Use `text-muted group-hover:text-primary` (or `text-primary`) with a subtle `group-hover:translate-x-0.5` chevron/arrow icon. Non-interactive cards (e.g., archived 0-stock sizes) stay `<div role="group">` with no pointer cursor, hover lift, or action cue.

---

## 5. Domain Components & Copy Rules

- **Quantities (`QuantityInput.vue`)**: Always two numeric fields — **Trays** + **Loose** (`inputmode="numeric"`), converted to/from integer egg counts solely via `shared/utils/quantity.ts` using per-tenant `eggs_per_tray`. Never hardcode `30` and never make the owner think or type in raw eggs where trays belong.
- **Prices**: Formatted via `formatPrice` (`shared/utils/price.ts`) in the farm's currency (`₱` default). Client default price pre-fills lines; sales and orders snapshot `price_per_tray`.
- **Orders vs Sales**:
  - **Orders** track delivery intent (`requested → confirmed → ready → partially_fulfilled → fulfilled`, plus `cancelled` via `OrderStatusBadge.vue`). Open orders surface as `"Owed on open orders"` / `"Short by"` on Inventory and never deduct on-hand stock.
  - **Sales** have **no status** — every non-voided sale is completed stock movement (direct or created from an order delivery). Row actions: `Edit`, `Print invoice`, `Void sale` (`SaleVoidedBadge.vue`).
- **Soft-archiving & Rejects**: Sizes and clients are never deleted — retired via `archived_at` (`Inactive size` / `Archived`). Rejects are always unsized (`size_id = null`) and excluded from sellable stock.
- **Client PII**: Never place client names or phone numbers in URLs, query parameters, page titles, or raw error messages.

---

## 6. Offline-First & Sync States

Farm screens read and mutate local SQLite WASM in OPFS (`app/local/worker.ts`) and sync asynchronously to Turso:

1. **Local farm reads/writes**: 0ms local reads; saves complete immediately offline with a success toast. Field errors validate locally (`useSubmitValidation`).
2. **Cloud sync indicator (`SyncStatusPill.vue`)**:
   - `Cloud synced` (`success`), `Syncing...` (`primary`), `Offline` (`neutral`), `{N} saved offline` (`warning`), `{N} sync issue(s)` (`error` → opens `SyncConflictsModal.vue` + top alert banner in `default.vue`).
3. **Device/tab guards**: Multi-tab OPFS lock (`OpfsLockOverlay.vue`) and local-data replacement confirmation (`ConfirmReplaceLocalDialog.vue`).
4. **Online-only flows (`/api/admin/*`, `/api/account/*`, auth)**: Require network; design `USkeleton` initial loading, subtle dim/disabled state during pagination/filter refetches, and inline `UAlert` (`color="error"`, `variant="subtle"`) with a `Retry` button.

---

## 7. Accessibility & Storybook Workflow

- **Upfront component & pattern lookup**: Before implementing new screens (`app/pages/**`) or changing shared components (`app/components/**`), inspect existing components and their story variants via the `storybook` MCP (`docs-list`, `docs-show`, `docs-show-story`, `stories-find-by-component`) when Storybook is running, or fall back to `references/component-catalog.md` and colocated `*.stories.ts` files. Also check sibling pages/components in `app/pages/farm/**` and `app/components/**` for matching interaction patterns (cards, hover/focus states, action cues). Use `bunx storybook skills ...` (never `npx`) when running Storybook CLI skill commands.
- **Story coverage & verification**: Every component under `app/components/**/*.vue` has a paired `*.stories.ts` file covering key visual states (default, empty, error, mobile) and `play` assertions where interactive; update `references/component-catalog.md` whenever a component is added or renamed. After changes to `app/components/**`, `*.stories.ts`, or shared theme/overlay utils, verify with `storybook` MCP `test-run` (`changed: true` / `files`) when Storybook is running or targeted `bunx vitest run --project storybook <affected-story-files>` otherwise; run full `bun run test:storybook` and `bun run build-storybook` for `.storybook/**` or shared theme/plugin changes.
- **Accessibility**: Tap targets `≥ 44px`, visible `<label>` / `UFormField` on every input, status never shown by color alone (pair icon + text label), `motion-reduce:*` respected on animations, and readable contrast in outdoor sunlight.

---

## 8. On-Demand Reference Guides

Load only the reference file relevant to your current task:

- **[component-catalog.md](references/component-catalog.md)** — Inventory of all built Tamago & Admin Vue components (`app/components/**`), UX composables (`useSheetKeyboard`, `useDetailStack`, `useSubmitValidation`), and `app/utils/*-copy.ts` modules so you reuse existing pieces instead of inventing duplicates.
- **[ux-review-checklist.md](references/ux-review-checklist.md)** — Step-by-step 8-point UX & Storybook audit rubric (`P0`/`P1`/`P2` severity scale + `storybook` MCP workflow) for reviewing built screens.
- **[generative-ui-prototype-template.md](references/generative-ui-prototype-template.md)** — Theme-safe HTML prototype pattern with a `Phone (375px)` / `Desktop` toggle for interactive `generative_ui` mockups.
