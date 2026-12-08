# Feature: Inventory adjustments

**Status:** done
**Owner sections:** PM → §1–2 · UX → §2.5 · Architect → §3 · Backend/Frontend → §4 · QA → §5

---

## 1. Story (PM)
As the farm owner, I want to log egg losses (breakage, spoilage, personal use, or other) and record physical stock recounts directly from the Inventory screen — without overwriting computed stock — so that my on-hand numbers stay trustworthy and match what is actually in the egg room.

**Why now / spec reference:** Product doc goals 2 & 5 ("always know what's on hand" and "trust the numbers: inventory reconciles closely enough to trust"); extends feature 06 (`docs/features/06-inventory.md`, Inventory screen). In day-to-day farm operations, eggs crack in storage, spoil, get taken home, or drift from paper counts. Today the owner has no honest way to account for post-production losses or stocktake variances without faking a sale or altering past production.

**Definitions (aligned with owner):**
- **On hand** per size = `good_production - non_voided_sales + non_voided_adjustments`, computed live by one shared computation. Inventory is never stored or overwritten.
- **Adjustment** = a single flat, append-only record for one size on a date (`adjusted_on`) carrying a signed egg delta (`delta_eggs`), a reason, and optional (or required for "Other") notes.
- **Void-only corrections:** adjustments are never edited or deleted; a mistake is corrected by voiding the entry (`voided_at`, one-way) and logging a new one.

## 2. Acceptance criteria (PM)
Example data used below (eggs per tray = 30): Large has 360 eggs on hand (600 produced − 240 sold = 12 trays); Medium has 300 eggs (10 trays); Small has 0; Jumbo has 90 eggs (3 trays). Starting Total on hand = 750 eggs (25 trays).

**Stock math and derived numbers**
- [ ] AC1 — On-hand per size is computed as `good_production - non_voided_sales + non_voided_adjustments`. Logging a loss of 1 tray + 5 loose (35 eggs) on Large saves a `-35` egg delta, lowering Large on-hand to 325 eggs (10 trays + 25 loose) and Total on hand to 715 eggs (23 trays + 25 loose).
- [ ] AC2 — Logging a downward recount on Medium (currently 300 eggs) with actual count 9 trays + 10 loose (280 eggs) saves a `-20` egg delta, updating Medium on-hand to 280 eggs (9 trays + 10 loose) and lowering Total on hand by 20 eggs.
- [ ] AC3 — Logging an upward recount on Jumbo (currently 90 eggs) with actual count 3 trays + 15 loose (105 eggs) saves a `+15` egg delta, updating Jumbo on-hand to 105 eggs (3 trays + 15 loose) and raising Total on hand by 15 eggs.
- [ ] AC4 — Adjustments never alter **Owed on open orders** ("For delivery"), production totals, or sales totals. If an adjustment causes a size's on-hand to fall below its owed eggs, the existing "Short by {trays + loose}" indicator updates immediately.
- [ ] AC5 — The updated on-hand figures agree everywhere in the app that uses the shared inventory computation: Inventory size cards, Inventory Total on hand, Log a sale / Deliver on-hand hints, and the Dashboard "On hand now" card. No new Dashboard card is added.
- [ ] AC6 — The Inventory footnote is updated to: *"On hand is good eggs produced minus eggs sold, plus or minus stock adjustments. Owed eggs are shown for information and are not taken off."*

**Entry points and modes (`Adjust stock` sheet)**
- [ ] AC7 — The Inventory screen provides two entry points to open the `Adjust stock` sheet: a header **"Adjust stock"** button (no size pre-selected, or default first selectable size per UX) and a quick action on each selectable size card that opens the sheet with that size pre-filled.
- [ ] AC8 — The `Adjust stock` sheet supports two modes: **Log loss** and **Recount stock**. Each submission records one size (flat row).
- [ ] AC9 — In **Log loss** mode, the owner enters lost quantity in **trays + loose** (two non-negative whole-number fields, converted via the farm's `eggs_per_tray` setting). Submitting 0 eggs (0 trays and 0 loose) is blocked with an inline validation message. Saved `delta_eggs` is strictly negative (`-lost_eggs`).
- [ ] AC10 — In **Recount stock** mode, the sheet displays the selected size's current on-hand (trays + loose and eggs) and lets the owner enter the **actual physical count** (`>= 0`, trays + loose). The sheet shows the computed difference (`actual - current_on_hand`) before submit. Submitting when `actual == current_on_hand` (a zero delta) is blocked with an inline validation message.
- [ ] AC11 — **Reasons and notes:**
  - In **Log loss** mode, the owner selects one of four reasons: **Damaged** (`damaged`), **Spoiled** (`spoiled`), **Personal use** (`personal_use`), or **Other** (`other`). Notes are optional for Damaged, Spoiled, and Personal use, and **required** (non-empty after trimming) when **Other** is selected.
  - In **Recount stock** mode, the reason is fixed to **Recount** (`recount`), and notes are optional.
- [ ] AC12 — **Date (`adjusted_on`):** defaults to today; backdating to earlier dates is allowed. Future dates are rejected with an inline validation message.
- [ ] AC13 — Logging a loss or recount from the Inventory screen takes **≤ 1 submit** after opening the sheet and updates the Inventory totals, size card, and Adjustment history immediately without a manual refresh.

**Corrections (void-only) and Adjustment history**
- [ ] AC14 — An inline **Adjustment history** section appears below the size cards on the Inventory screen, ordered newest first, showing each entry's date, size, signed quantity (`+`/`−` trays + loose and egg count), reason label, and note (if present).
- [ ] AC15 — Adjustments have **no edit and no delete** controls. Each non-voided adjustment row offers a **Void** action that asks for confirmation before voiding.
- [ ] AC16 — Voiding an adjustment is one-way: it sets `voided_at`, keeps the record in storage, immediately reverses `delta_eggs` in on-hand and Total on hand (e.g. voiding the Large `-35` loss returns Large from 325 back to 360 eggs), and removes the row from the default history list.
- [ ] AC17 — A **"Show voided"** toggle (off by default, matching Sales) reveals voided adjustments in the history list, clearly marked as voided (not by colour alone) with no Void action on already-voided rows.
- [ ] AC18 — When no adjustments have been logged yet (or all adjustments are voided while "Show voided" is off), the Adjustment history section shows a quiet empty state (e.g. no broken list or placeholder errors).

**Edge cases**
- [ ] AC19 — **Loss exceeding current on-hand:** if the owner enters a loss larger than the selected size's current on-hand (e.g. 13 trays lost when Large has 12 trays on hand), the sheet shows a clear **soft warning** (not by colour alone) and **still allows saving**. Saving produces the true negative on-hand (`-30 eggs` / `-1 tray`), never clamped to 0.
- [ ] AC20 — **Archived (inactive) sizes:** an archived size with non-zero on-hand stock can still be adjusted (appears in the size selector and has the card quick action, e.g. to write off or recount to 0). An archived size with `0` on-hand cannot be selected for new adjustments (excluded from the selector and has no quick-adjust action).
- [ ] AC21 — **Empty inventory state:** when no production (and no sales or adjustments) has been logged yet, the Inventory screen keeps the existing empty state (*"No inventory yet. Log production to see stock."* with the **"Go to Production"** button) and does not show the "Adjust stock" button, size cards, or Adjustment history.

**Offline-first, sync, and tenancy**
- [ ] AC22 — **Offline-first operation:** logging a loss, logging a recount, and voiding an adjustment all work while the device is offline, persist immediately to local OPFS SQLite, update on-hand and history immediately, and sync to Turso via the outbox once connectivity returns.
- [ ] AC23 — **Offline recount notice:** when the device is offline and **Recount stock** mode is active, the sheet displays a quiet inline note explaining that the recount is calculated against this device's current stock.
- [ ] AC24 — **Cross-tenant isolation:** adjustments belong strictly to the signed-in farm. Another farm's adjustments never appear in history and never affect this farm's on-hand or totals.

**Mobile and display**
- [ ] AC25 — On a `~375px`-wide phone, nothing scrolls sideways on the Inventory screen or inside the `Adjust stock` sheet; all interactive controls (header button, card quick action, mode switch, reason choices, submit, Void, "Show voided") have `≥ 44px` touch targets; quantity inputs use numeric keypads (`inputmode="numeric"`); tray figures are not truncated.
- [ ] AC26 — All tray inputs and displays use the farm's `eggs_per_tray` setting through the shared conversion helper (never hardcoded 30). Changing `eggs_per_tray` updates displayed trays while stored `delta_eggs` and egg counts remain exact.
- [ ] AC27 — Warnings, negative deltas, shortages, and voided badges never rely on colour alone; every state has a text label (and icon where appropriate).

**Out of scope:**
- Editing or hard-deleting adjustments (void-only by design).
- Multi-size batch adjustments or full-farm stocktake wizard in one submit (one size per adjustment in v1).
- New Dashboard cards, loss/shrinkage analytics, charts, or CSV/print exports.
- Cost/financial valuation of lost eggs or accounting/ledger entries.
- Pre-production rejects (continue to be logged as rejects on the Production screen, never as inventory adjustments).
- Multi-user approval workflows or role permissions.

**Open questions for owner:** None — all product rules were confirmed prior to drafting.

**Notes for UX & Architect (non-blocking):**
1. **Negative on-hand copy:** Feature 06 currently shows `"Sales are ahead of logged production"` when `on_hand < 0`. With adjustments able to push on-hand negative (AC19), UX may want to broaden that note slightly (e.g. `"Stock is below zero — sales or adjustments are ahead of logged production"`) so it isn't misleading when caused by a loss adjustment.
2. **`hasAny` empty-state condition:** Confirm `hasAny` checks `good production OR non-voided sales OR any adjustment` (or non-voided adjustment) so an adjustment-only edge case never hides adjustment history behind the empty state.
3. **Header button pre-selection:** Confirm whether tapping the header **"Adjust stock"** button opens with no size selected (prompting a pick) or defaults to the first active size; tapping a size card always pre-fills that size (AC7).

---

## 2.5 UX design (UX Designer)

- **Surface:** Farm offline-first (`/farm/inventory`).
- **Main-path tap counts:**
  - **Log loss from a size card:** 3 taps (card `Adjust` → pick reason → enter qty & `Save loss`).
  - **Log loss from header:** 4 taps (`Adjust stock` → confirm/pick size → pick reason → enter qty & `Save loss`).
  - **Recount stock from a size card:** 4 taps (card `Adjust` → `Recount stock` tab → enter physical count → `Save recount`).
  - **Void an adjustment:** 2 taps (`Void` on history row → `Void adjustment` in confirm dialog).

### Resolved UX Decisions
1. **Negative on-hand copy:** Broaden `INVENTORY_COPY.negativeNote` from `"Sales are ahead of logged production"` to `"Stock is below zero — check logged production, sales, or adjustments"` so it stays accurate whether caused by a backdated sale or a loss adjustment.
2. **Header "Adjust stock" default size:** Pre-select the **first active size** (in farm `sortOrder`) when opening from the header button, saving 1 tap while keeping all selectable sizes 1 tap away. Tapping a size card's `Adjust` button always pre-selects that specific size (including an archived size with non-zero on-hand).

### Layouts & Components

**1. Inventory Screen — Mobile (`~375px`) & Desktop (`lg+`)**
- **Header action (`usePrimaryAction` / page header):** `UButton` (`size="xl"`, `icon="i-lucide-sliders-horizontal"`, label `"Adjust stock"`, hidden when `isEmpty`).
- **Total on hand (`InventoryTotalCard`):** Unchanged structure; live-updates immediately from local OPFS query.
- **Size cards (`InventorySizeCard`, 1-col mobile / 2-col `sm` / 4-col `xl`):**
  - Adds a compact footer/action button (`UButton`, `variant="ghost"`, `color="neutral"`, `size="sm"`, `min-h-11` on mobile, `icon="i-lucide-sliders-horizontal"`, label `"Adjust"`) on every active size and any archived size with `onHandEggs !== 0`. Omitted on archived sizes with `onHandEggs === 0`.
- **Footnote:** Updated to AC6 exact copy.
- **Adjustment history (`InventoryAdjustmentList`):** Inline section below the footnote (`mt-6`), using the same `useElementSize` (`TABLE_MIN_WIDTH = 720`) responsive switch as `SalesList.vue`, `OrdersList.vue`, and `ClientsList.vue`:
  - Section header: `"Adjustment history"` + `USwitch` (`"Show voided"`, default `false`, `min-h-11` wrapper).
  - **Desktop (`≥ 720px` container width):** Table inside `rounded-2xl bg-default border border-default/80 shadow-xs` with columns: **Date** | **Size** (color pill) | **Reason** (`UBadge`) | **Adjustment** (right-aligned `tabular-nums`: signed trays + loose & signed egg count) | **Notes** (muted, `"—"` if empty) | **Action** (`Void` ghost error button, or `Voided` badge).
  - **Mobile (`< 720px` container width):** Stacked cards showing date, size color pill, reason badge (`UBadge`), signed delta (`formatQtySigned` + signed egg count in `tabular-nums`), optional note, and `Void` button (`UButton`, `variant="ghost"`, `color="error"`, `min-h-11`).
  - Rows ordered newest first (`adjusted_on DESC, created_at DESC`).
  - Voided rows (only when `"Show voided"` is on): `opacity-60`, `line-through` on delta, `UBadge` (`icon="i-lucide-ban"`, label `"Voided"`, `color="neutral"`, `variant="subtle"`), no `Void` button.

```
Mobile (~375px)
+-------------------------------------+
| Inventory            [Adjust stock] |  top bar / primary action
+-------------------------------------+
| +---------------------------------+ |  InventoryTotalCard
| |          Total on hand          | |
| |            25 trays             | |
| |            750 eggs             | |
| |  [Truck] Owed on orders: 13 t   | |
| +---------------------------------+ |
| +---------------------------------+ |  InventorySizeCard
| | (o) Large           [v In Stock]| |
| | 12 trays                        | |
| | 360 eggs on hand                | |
| | ------------------------------- | |
| | [Truck] Owed: 10 t    [Adjust]  | |
| +---------------------------------+ |
| On hand is good eggs produced minus |  updated footnote
| eggs sold, plus or minus stock      |
| adjustments. Owed eggs are shown... |
|                                     |
| Adjustment history  [ ] Show voided |
| +---------------------------------+ |
| | Dec 5 · (o) Large · [Damaged]   | |
| | -1 tray + 5 loose (-35 eggs)    | |
| | "Dropped tray in egg room"      | |
| |                          [Void] | |
| +---------------------------------+ |
+-------------------------------------+
```

**2. `Adjust stock` Sheet (`InventoryAdjustSheet` — `UModal` with `:ui="sheetUi(480)"` + `useSheetKeyboard`)**
- Bottom sheet (`rounded-t-2xl`, `max-h-88dvh`) on mobile; centered `480px` dialog (`rounded-2xl`) on `md+`.
- **Mode switch:** Two equal-width segmented buttons (`min-h-11`): `Log loss` | `Recount stock`.
- **Size selector:** Selectable pills (or `USelectMenu` if > 6 sizes) showing size color dot, name, and `"Inactive"` badge if archived; lists active sizes + archived sizes with `onHandEggs !== 0`.
- **Current on-hand strip:** Subtle `bg-elevated` pill/row: `Currently on hand: 12 trays (360 eggs)`.
- **Log loss mode:**
  - Reason buttons (2×2 grid, `min-h-11`): `Damaged`, `Spoiled`, `Personal use`, `Other`.
  - `QuantityInput` (`Trays` + `Loose`, `size="xl"`, `inputmode="numeric"`).
  - Soft warning `UAlert` (`color="warning"`, `variant="subtle"`, `icon="i-lucide-triangle-alert"`) when `lostEggs > currentOnHandEggs`: *"This is more than the {current} currently on hand. Saving will bring {size} to {resulting}."* Submit stays enabled.
  - Date (`UInput type="date"`, `size="xl"`, max = today) + Notes (`UTextarea`, `"Notes (optional)"` or `"Notes (required)"` for `Other`).
  - Primary CTA: `UButton` (`size="xl"`, `color="primary"`, `"Save loss"`).
- **Recount stock mode:**
  - When offline, quiet `UAlert` (`color="neutral"`, `variant="subtle"`, `icon="i-lucide-wifi-off"`): *"You're offline. This recount is calculated against this device's current stock."*
  - `QuantityInput` labeled `"Actual physical count"` (`Trays` + `Loose`, `>= 0`, `size="xl"`, `inputmode="numeric"`).
  - Live computed difference preview box showing signed delta (`+15 loose (+15 eggs)` or `−20 loose (−20 eggs)`) with icon + label, or `"No change from current stock"` when `delta === 0`.
  - Date (`UInput type="date"`, `size="xl"`, max = today) + Notes (`"Notes (optional)"`).
  - Primary CTA: `UButton` (`size="xl"`, `color="primary"`, `"Save recount"` — disabled with inline message when `delta === 0`).

**3. Void Confirmation (`InventoryAdjustVoidDialog` — `UModal` centered)**
- Mirrors `SaleVoidDialog.vue`: displays size, signed delta, reason, and exact stock impact (*"This will add 35 eggs back to Large on hand"* / *"This will remove 15 eggs from Jumbo on hand"*), noting voiding cannot be undone. Buttons: `"Cancel"` (`variant="ghost"`) and `"Void adjustment"` (`color="error"`, `size="xl"`).

### States (Offline-First `/farm/inventory`)
- **Default:** Instant local OPFS read; saving or voiding writes to local SQLite + outbox, updates on-hand and history immediately, and shows a brief toast (`"Loss logged"`, `"Recount saved"`, `"Adjustment voided"`).
- **Validation (inline):** `0` loss qty (`"Enter at least 1 egg."`), `0` recount delta (`"Count matches current stock — nothing to adjust."`), future date (`"Date cannot be in the future."`), blank note for `Other` (`"Add a short note explaining this loss."`).
- **Empty inventory (`!hasAny`):** Existing `AppPlaceholder` (*"No inventory yet. Log production to see stock."* + `"Go to Production"`). Header `"Adjust stock"` button and Adjustment history are hidden.
- **Empty adjustment history:** Quiet inline message (*"No stock adjustments yet."*; or *"No active adjustments. Turn on Show voided to see voided entries."* when voided rows exist).
- **Offline:** Full log + void functionality; Recount mode shows the quiet offline notice.

### Copy Table
| Element | Exact Copy |
|---|---|
| Header CTA / Card quick action | `Adjust stock` / `Adjust` |
| Sheet title / Mode tabs | `Adjust stock` · `Log loss` · `Recount stock` |
| Loss reasons | `Damaged` · `Spoiled` · `Personal use` · `Other` |
| Recount reason badge | `Recount` |
| Soft warning (loss > on-hand) | `This is more than the {qty} currently on hand. Saving will bring {size} to {after}.` |
| Offline recount notice | `You're offline. This recount is calculated against this device's current stock.` |
| Negative on-hand card note | `Stock is below zero — check logged production, sales, or adjustments` |
| Updated Inventory footnote | `On hand is good eggs produced minus eggs sold, plus or minus stock adjustments. Owed eggs are shown for information and are not taken off.` |
| History section / toggle / badge | `Adjustment history` · `Show voided` · `Voided` |
| Toasts | `Loss logged` · `Recount saved` · `Adjustment voided` |

### Accessibility & Sunlight
- All interactive controls `≥ 44px` (`size="xl"` / `min-h-11`); `inputmode="numeric"` on tray/loose fields; `tabular-nums` on all counts and deltas; icons + text labels on every warning, shortage, negative, and voided state (never color alone); `amber-600` light / `amber-400` dark contrast preserved.

### Data the UI Needs (for Architect)
- **Signed compound quantity formatting:** When a signed quantity or delta has both trays and loose eggs (e.g. `-35` or `+35` at `30` eggs/tray), wrap the magnitude in parentheses after the sign — `-(1 tray + 5)` / `+(1 tray + 5)` — so `-1 tray + 5` isn't misread as `-30 + 5`. Single-term values keep `−2 trays` / `−15 eggs` without parentheses. (Architect to update `formatQtySigned` / add `formatQtyDelta` in `shared/utils/quantity.ts` and adjust `tests/unit/inventory.spec.ts` if changing `formatQtySigned` globally.)
- `getInventory` / local inventory query includes `SUM(delta_eggs) WHERE voided_at IS NULL` per `size_id`, and `hasAny` accounts for adjustments.
- `listAdjustments({ includeVoided?: boolean })` returning `{ id, adjustedOn, sizeId, sizeName, sizeColorSlot, sizeActive, deltaEggs, reason, notes, voidedAt, createdAt }[]` ordered newest first.
- `createAdjustment({ adjustedOn, sizeId, deltaEggs, reason, notes })` and `voidAdjustment(id)` mutations wired through local OPFS worker + sync outbox.

## 3. Technical design (Architect)

### 3.1 Data & Schema (`core/db/schema.ts`, `server/db/turso.ts`, `app/local/worker.ts`, `app/local/sync-helpers.ts`)

Each farm has its own isolated SQLite database (local OPFS SQLite WASM on the client; per-tenant Turso libSQL in the cloud). Mirroring `sales` and `production` in `core/db/schema.ts` (re-exported by `server/db/schema/tenant.ts`), `inventory_adjustments` lives in the tenant DB without a `tenant_id` column on the table itself; `TenantDb` (`server/utils/db.ts`) enforces physical + logical tenant isolation at the connection/session boundary.

#### Drizzle Schema (`core/db/schema.ts`)
Add two tables to `core/db/schema.ts`:

```ts
export const inventoryAdjustments = sqliteTable(
  'inventory_adjustments',
  {
    id: text('id').primaryKey(),
    adjustedOn: text('adjusted_on').notNull(), // ISO calendar date 'YYYY-MM-DD'
    sizeId: text('size_id')
      .notNull()
      .references(() => sizes.id),
    deltaEggs: integer('delta_eggs').notNull(), // Signed integer; CHECK (delta_eggs != 0)
    reason: text('reason', {
      enum: ['damaged', 'spoiled', 'personal_use', 'other', 'recount'],
    }).notNull(),
    notes: text('notes'), // Nullable; required non-empty when reason = 'other'
    voidedAt: text('voided_at'), // One-way ISO date ('YYYY-MM-DD'), matching sales.voidedAt
    createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
    updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
  },
  table => [
    index('inventory_adjustments_date_idx').on(table.adjustedOn, table.createdAt),
    index('inventory_adjustments_size_idx').on(table.sizeId),
    index('inventory_adjustments_voided_idx').on(table.voidedAt),
  ],
)

export const adjustmentSubmissions = sqliteTable('adjustment_submissions', {
  id: text('id').primaryKey(), // Client submissionId for idempotent create/outbox replay
  adjustmentId: text('adjustment_id')
    .notNull()
    .references(() => inventoryAdjustments.id, { onDelete: 'cascade' }),
  payloadHash: text('payload_hash').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
})
```

#### SQLite DDL, Check Constraints & Migrations
- **Check constraints in SQL DDL** (`TABLE_DEFINITIONS` in `app/local/worker.ts` + `migrateTenantDatabase` in `server/db/turso.ts` + `migrateLocalSchema` in `app/local/sync-helpers.ts`):
  ```sql
  CREATE TABLE IF NOT EXISTS inventory_adjustments (
    id TEXT PRIMARY KEY,
    adjusted_on TEXT NOT NULL,
    size_id TEXT NOT NULL REFERENCES sizes(id),
    delta_eggs INTEGER NOT NULL CHECK (delta_eggs != 0),
    reason TEXT NOT NULL CHECK (reason IN ('damaged', 'spoiled', 'personal_use', 'other', 'recount')),
    notes TEXT,
    voided_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS inventory_adjustments_date_idx ON inventory_adjustments (adjusted_on, created_at);
  CREATE INDEX IF NOT EXISTS inventory_adjustments_size_idx ON inventory_adjustments (size_id);
  CREATE INDEX IF NOT EXISTS inventory_adjustments_voided_idx ON inventory_adjustments (voided_at);

  CREATE TABLE IF NOT EXISTS adjustment_submissions (
    id TEXT PRIMARY KEY,
    adjustment_id TEXT NOT NULL REFERENCES inventory_adjustments(id) ON DELETE CASCADE,
    payload_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  ```
- **Schema version bumps:**
  - Bump `TENANT_SCHEMA_USER_VERSION` from `4` → `5` in `server/db/turso.ts` (add `v4 -> v5` migration block creating both tables and indexes).
  - Bump `LOCAL_SCHEMA_USER_VERSION` from `4` → `5` in `app/local/sync-helpers.ts` (add `currentVersion < 5` migration block creating both tables and indexes).
  - Add both tables to `TABLE_DEFINITIONS` in `app/local/worker.ts` for fresh OPFS databases.
- **Named Drizzle migration:** Generate tenant migration with:
  ```bash
  bun run db:generate:tenant -- --name create_inventory_adjustments
  ```

---

### 3.2 Tenancy, Isolation & Sync Impact

- **Tenancy & Handler Wrapping:**
  - Every Nitro route under `server/api/inventory/adjustments/*` MUST be wrapped in `defineTenantHandler` (`server/utils/handlers.ts`), which verifies the Firebase session, resolves `tenantId` from Control DB `memberships`, opens the tenant's isolated Turso DB via `createTenantDb(event, tenantId)`, and never reads `tenant_id` from client input.
  - Repositories (`core/repositories/inventory.ts`, re-exported by `server/repositories/inventory.ts`) only execute via `TenantDb.rpc(...)` and never log raw notes or error objects (SQL/TM error codes only).
- **Shared On-Hand & `hasAny` Computation (`server/db/adapter.ts`):**
  - Update `getOnHandMap(sizeIds?, db)` in `server/db/adapter.ts` to query non-voided adjustments:
    ```ts
    const adjRows = await db
      .select({
        sizeId: schema.inventoryAdjustments.sizeId,
        eggs: sql<number>`coalesce(sum(${schema.inventoryAdjustments.deltaEggs}), 0)`,
      })
      .from(schema.inventoryAdjustments)
      .where(isNull(schema.inventoryAdjustments.voidedAt))
      .groupBy(schema.inventoryAdjustments.sizeId)
    ```
    And compute per-size on-hand as:
    `onHandEggs = (prodMap.get(id) ?? 0) - (soldMap.get(id) ?? 0) + (adjMap.get(id) ?? 0)`
  - Update `case 'get_inventory':` in `server/db/adapter.ts` to use the exact same `adjMap` (or `getOnHandMap`) so Inventory, Dashboard "On hand now", Sales/Deliveries on-hand hints, and `checkSaleShortfall` all share one computation (AC1–AC5).
  - Update `hasAny` in `get_inventory`:
    ```ts
    const anyAdj = await exec.select({ id: schema.inventoryAdjustments.id }).from(schema.inventoryAdjustments).limit(1)
    const hasAny = prodGood.length > 0 || nonVoidSales.length > 0 || anyAdj.length > 0
    ```
    (If no good production, no non-voided sales, and no adjustments exist, `hasAny` is `false` per AC21; if adjustments exist—even if all are voided—`hasAny` is `true` so Adjustment history and "Show voided" remain accessible.)
- **Sync Outbox, Push, Pull & Snapshot:**
  - **Outbox mutation types:** `create_adjustment` and `void_adjustment`.
    - `app/local/worker.ts`: wrap `POST /api/inventory/adjustments` (`createAdjustment` + `recordOutboxMutation('create_adjustment', ...)`) and `POST /api/inventory/adjustments/:id/void` (`voidAdjustment` + `recordOutboxMutation('void_adjustment', ...)`) in `runSerializedAtomicMutation`.
  - **Sync push (`shared/schemas/sync.ts`, `core/utils/sync-payload.ts`, `server/db/adapter.ts`):**
    - Add `create_adjustment` and `void_adjustment` to `syncPushMutationSchema` in `shared/schemas/sync.ts`.
    - Add `normalizeMutationForRpc` cases in `core/utils/sync-payload.ts`.
    - In `server/db/adapter.ts`: handle `create_adjustment` (`entityType: 'inventory_adjustments'`, `action: 'insert'`) and `void_adjustment` (`entityType: 'inventory_adjustments'`, `action: 'update'`) in `dispatchRpc` and `buildChangeLogEntry`.
    - Add `'inventory_adjustments'` to `SyncEntityType` and `SYNC_MUTATION_META` in `shared/constants/sync-errors.ts`, plus TM error descriptors:
      - `TM057`: zero delta / invalid reason (`validation_failed`)
      - `TM058`: notes required when `reason === 'other'` (`validation_failed`)
      - `TM059`: adjustment not found (`not_found`)
  - **Sync pull (`app/local/sync-helpers.ts`):**
    - Handle `op === 'create_adjustment'`, `op === 'void_adjustment'`, and `entityType === 'inventory_adjustments'` in `applyRemoteChangesOps` (upsert row on create; update `voided_at` & `updated_at` on void; delete on `action === 'delete'`).
    - Include `inventory_adjustments` count in `summarizeLocalData` (`hasData`) and format `create_adjustment` / `void_adjustment` in `formatFailedMutation`.
  - **Snapshots (`sync_export_snapshot`, `sync_snapshot`, `exportFullSnapshot`, `importFullSnapshot`, `farmSnapshotSchema`):**
    - Include `inventoryAdjustments` and `adjustmentSubmissions` in `FarmSnapshotPayload` (`core/utils/sync-payload.ts`), `farmSnapshotSchema` (`shared/schemas/sync.ts`), `sync_export_snapshot` / `sync_snapshot` (including `hasExistingData` check), and `worker.ts` `exportFullSnapshot()` / `importFullSnapshot()`.

---

### 3.3 Shared Helpers, Types & Schemas

#### `shared/utils/quantity.ts`
- **Parenthesized compound signed quantities (§2.5 UX note):**
  - Update `formatQtySigned(eggs: number, eggsPerTray: number, locale?: string): string`:
    When `eggs < 0`, format `const mag = formatQty(-eggs, eggsPerTray, locale)`. If `mag.includes(' + ')` (i.e. both trays and loose are non-zero), return `-(${mag})` (e.g. `-(1 tray + 5)`); otherwise return `-${mag}` (e.g. `-2 trays`, `-15 eggs`, `-1 egg`).
  - Add `formatQtyDelta(eggs: number, eggsPerTray: number, locale?: string): string`:
    - `eggs === 0` → `formatQty(0, eggsPerTray, locale)` (`'0 eggs'`)
    - `eggs > 0` → `const mag = formatQty(eggs, eggsPerTray, locale)`; return `mag.includes(' + ') ? \`+(\${mag})\` : \`+\${mag}\`` (e.g. `+(1 tray + 5)`, `+2 trays`, `+15 eggs`)
    - `eggs < 0` → `formatQtySigned(eggs, eggsPerTray, locale)`
  - Update `tests/unit/inventory.spec.ts` (`formatQtySigned(-45, 30)` → `'-(1 tray + 15)'`) and add unit tests for `formatQtyDelta`.

#### `shared/types/api.ts`
```ts
export type InventoryAdjustmentReason = 'damaged' | 'spoiled' | 'personal_use' | 'other' | 'recount'

export interface InventoryAdjustment {
  id: string
  adjustedOn: IsoDate
  sizeId: string
  deltaEggs: number
  reason: InventoryAdjustmentReason
  notes: string | null
  voidedAt: IsoDate | null
  createdAt: string
}

export interface ListAdjustmentsResponse {
  adjustments: InventoryAdjustment[]
}

export interface CreateAdjustmentRequest {
  submissionId: string
  adjustedOn: IsoDate
  sizeId: string
  deltaEggs: number
  reason: InventoryAdjustmentReason
  notes?: string | null
}

export interface CreateAdjustmentResponse {
  adjustment: InventoryAdjustment
  replayed: boolean
}

export interface VoidAdjustmentResponse {
  adjustment: InventoryAdjustment
  changed: boolean
}
```
*(Size name, `colorSlot`, and `active` flag are resolved on the client via `useFarm().sizeById(adj.sizeId)`, which includes archived sizes — matching `SalesList.vue` and `OrdersList.vue`.)*

#### `shared/schemas/inventory.ts`
- `createAdjustmentSchema`:
  - `submissionId`: `z.string().trim().min(1).max(128)`
  - `adjustedOn`: `YYYY-MM-DD` calendar date (must not be in the future: `adjustedOn <= today` checked in UI and `<= utcMaxDate()` in adapter)
  - `sizeId`: `z.string().trim().min(1).max(128)`
  - `deltaEggs`: `z.number().int().min(-1_000_000).max(1_000_000).refine(n => n !== 0, 'Adjustment cannot be zero.')`
  - `reason`: `z.enum(['damaged', 'spoiled', 'personal_use', 'other', 'recount'])`
  - `notes`: `z.string().trim().max(500).nullable().optional()`
  - `.refine(d => d.reason !== 'other' || Boolean(d.notes && d.notes.trim().length > 0), { path: ['notes'], message: 'Add a short note explaining this loss.' })`
- `listAdjustmentsQuerySchema`:
  - `includeVoided`: `z.coerce.boolean().optional().default(false)`

---

### 3.4 Server API, Repositories & Local Worker Contracts

#### Repositories (`core/repositories/inventory.ts` & `server/repositories/inventory.ts`)
Keep `getInventory(db)` and add:
- `listAdjustments(db: TenantDb, opts?: { includeVoided?: boolean }): Promise<ListAdjustmentsResponse>` → `db.rpc('list_adjustments', { p_include_voided: Boolean(opts?.includeVoided) })`
- `createAdjustment(db: TenantDb, input: CreateAdjustmentRequest): Promise<CreateAdjustmentResponse>` → `db.rpc('create_adjustment', ...)`
- `voidAdjustment(db: TenantDb, id: string): Promise<VoidAdjustmentResponse>` → `db.rpc('void_adjustment', { p_adjustment_id: id })`

#### Adapter RPC Rules (`server/db/adapter.ts`)
- **`list_adjustments`:** Returns adjustments ordered by `adjustedOn DESC, createdAt DESC` (`voidedAt IS NULL` unless `p_include_voided = true`).
- **`create_adjustment`:**
  1. Check `adjustment_submissions` by `p_submission_id` with SHA-256 `payloadHash` (`adjustedOn`, `sizeId`, `deltaEggs`, `reason`, `notes`). If found with matching hash, return `{ adjustment, replayed: true }`; if hash differs, throw `TM038`.
  2. Validate `deltaEggs` is non-zero integer within `[-1_000_000, 1_000_000]` (`TM057`), `adjustedOn <= utcMaxDate()` (`TM002`), `reason` valid (`TM057`), `notes` non-empty when `reason === 'other'` (`TM058`).
  3. Verify `sizeId` exists in `sizes` (`TM001`). If `size.archivedAt !== null`, check current `onHandEggs` for that size via `getOnHandMap([sizeId], tx)`; if `onHandEggs === 0`, reject with `TM012` (AC20).
  4. Insert into `inventory_adjustments` and `adjustment_submissions` in one transaction (`withTx`) and return `{ adjustment, replayed: false }`.
- **`void_adjustment`:**
  1. Look up `inventory_adjustments` by `p_adjustment_id`; if missing throw `TM059` (`404 not_found`).
  2. If `voidedAt !== null`, return `{ adjustment, changed: false }` (idempotent).
  3. Set `voidedAt = todayUtcDate()`, `updatedAt = now` and return `{ adjustment, changed: true }`.

#### Nitro Routes (`server/api/inventory/adjustments/`) & Local Worker (`app/local/worker.ts`)
All Nitro routes wrap with `defineTenantHandler`, and `app/local/worker.ts` implements the identical routes in `handleExecute`:
- `GET /api/inventory/adjustments?includeVoided=true|false` → `200 ListAdjustmentsResponse`
- `POST /api/inventory/adjustments` (body: `CreateAdjustmentRequest`) → `200 CreateAdjustmentResponse | 400 validation_failed | 409 conflict`
- `POST /api/inventory/adjustments/:id/void` (no body) → `200 VoidAdjustmentResponse | 404 not_found`

---

### 3.5 Frontend Architecture (`app/`)

- **Copy (`app/utils/inventory-copy.ts`):**
  - Update `INVENTORY_COPY.negativeNote` → `'Stock is below zero — check logged production, sales, or adjustments'`
  - Update `INVENTORY_COPY.footnote` → `'On hand is good eggs produced minus eggs sold, plus or minus stock adjustments. Owed eggs are shown for information and are not taken off.'`
  - Add adjustment copy keys (header CTA `Adjust stock`, card CTA `Adjust`, mode tabs `Log loss` / `Recount stock`, reason labels `Damaged` / `Spoiled` / `Personal use` / `Other` / `Recount`, soft warning, offline recount notice, history header / `Show voided` / `Voided` / empty states, void confirm copy, validation messages, toasts `Loss logged` / `Recount saved` / `Adjustment voided`).
- **Composable (`app/composables/useInventory.ts`):**
  - Extend `useInventory()` (or add `useInventoryAdjustments()` used alongside it on `/farm/inventory`) to manage:
    - `adjustments`, `includeVoided`, `adjustmentsStatus`, `pendingVoidIds`
    - `load()` fetches `/api/inventory` and `/api/inventory/adjustments` in parallel (respecting `seq` and `farm.id` guards).
    - `setIncludeVoided(val)` reloads adjustments list.
    - `createAdjustment(req)` → `POST /api/inventory/adjustments` → refreshes inventory + adjustments immediately.
    - `voidAdjustment(id)` → `POST /api/inventory/adjustments/:id/void` → refreshes inventory + adjustments immediately.
- **Page (`app/pages/farm/inventory.vue`):**
  - Register `usePrimaryAction` (`label: 'Adjust stock'`, `icon: 'i-lucide-sliders-horizontal'`, active only when `showContent`, opening `InventoryAdjustSheet` with the first active size pre-selected).
  - Pass `@adjust="openAdjust(size.id)"` to `InventorySizeCard`.
  - Render `InventoryAdjustmentList` below the footnote (`mt-6`) when `showContent`.
  - Render `InventoryAdjustSheet` (`v-model:open`) and `InventoryAdjustVoidDialog` (`v-model:open`).
- **Components & Nuxt UI v4 Primitives:**
  1. `app/components/InventorySizeCard.vue` *(updated)*: Add footer/action `UButton` (`variant="ghost"`, `color="neutral"`, `size="sm"`, `class="min-h-11 sm:min-h-0"`, `icon="i-lucide-sliders-horizontal"`, `label="Adjust"`) when `size.active || size.onHandEggs !== 0` (omitted when archived with `onHandEggs === 0`). Emits `adjust`.
  2. `app/components/InventoryAdjustSheet.vue` *(new)*:
     - `UModal` with `:ui="sheetUi(480)"` + `useSheetKeyboard`.
     - Segmented mode switch (`Log loss` | `Recount stock`, `min-h-11`).
     - Size selector (`SizeChipPicker` or `USelectMenu` if > 6 selectable sizes) filtered to `s.active || s.onHandEggs !== 0`.
     - Current on-hand strip (`bg-elevated rounded-xl`).
     - `QuantityInput` (`size="xl"`, `inputmode="numeric"`).
     - Log loss mode: 2×2 reason `UButton` grid (`min-h-11`), soft warning `UAlert` (`color="warning"`, `variant="subtle"`, `icon="i-lucide-triangle-alert"`) when `lostEggs > currentOnHandEggs`.
     - Recount mode: offline notice `UAlert` (`color="neutral"`, `variant="subtle"`, `icon="i-lucide-wifi-off"`) when `!isOnline`, live delta preview using `formatQtyDelta`.
     - Date `UInput` (`type="date"`, `size="xl"`, `max = localToday`), Notes `UTextarea`, inline validation via `useSubmitValidation`.
  3. `app/components/InventoryAdjustmentList.vue` *(new)*:
     - Uses `useElementSize` (`TABLE_MIN_WIDTH = 720`) matching `SalesList.vue`.
     - Header with `"Adjustment history"` and `USwitch` (`"Show voided"`, `min-h-11` wrapper).
     - Desktop table (`rounded-2xl bg-default border border-default/80 shadow-xs`) + mobile card stack (`tabular-nums`, size color pill, reason `UBadge`, `formatQtyDelta` + signed egg count, notes, `Void` `UButton` `variant="ghost"` `color="error"` `min-h-11`, or `Voided` `UBadge` `icon="i-lucide-ban"`).
     - Quiet empty states when no adjustments or all voided.
  4. `app/components/InventoryAdjustVoidDialog.vue` *(new)*:
     - Centered `UModal` mirroring `SaleVoidDialog.vue`: displays size, signed delta (`formatQtyDelta`), reason, exact stock impact sentence, `Cancel` (`variant="ghost"`, first in DOM) and `Void adjustment` (`color="error"`, `size="xl"`).
- **Storybook & Catalog:**
  - Update `app/components/InventorySizeCard.stories.ts` (cover `Adjust` button visible on active & archived-nonzero, hidden on archived-zero).
  - Create colocated `InventoryAdjustSheet.stories.ts`, `InventoryAdjustmentList.stories.ts`, `InventoryAdjustVoidDialog.stories.ts` (including `play` tests for portaled `UModal` content via `within(document.body)` and responsive `*AllBy*` queries).
  - Update `.agents/skills/tamago-design-system/references/component-catalog.md` with the 3 new Inventory components.

---

### 3.6 Invariants at Risk

1. **Inventory is computed, never stored (`GEMINI.md`):** Adjustments never mutate a stored stock column; `onHandEggs` is always computed live as `good_production - non_voided_sales + non_voided_adjustments` in `getOnHandMap` / `get_inventory` so Inventory, Dashboard, Sales shortfall checks, and Deliveries always agree (AC1–AC5).
2. **Void-only corrections, never edit or delete (`GEMINI.md`, AC15–AC16):** `inventory_adjustments` has no `update` or `delete` endpoints/mutations; `void_adjustment` sets `voided_at` one-way, preserves the row, and drops it from the `WHERE voided_at IS NULL` sum.
3. **Eggs as stored unit / per-tenant `eggs_per_tray` (`GEMINI.md`, AC26):** Stored `delta_eggs` is always integer eggs; UI converts trays+loose via `shared/utils/quantity.ts` and `useFarm().eggsPerTray` (never hardcoded 30).
4. **Orders vs Sales separation (AC4):** Adjustments never touch `orders`, `order_lines`, `production`, or `sales` tables; `owedEggs` and sales totals remain unaffected.
5. **Database-per-tenant isolation & no client `tenant_id` (AC24):** All Nitro routes use `defineTenantHandler`; `tenantId` comes solely from verified Firebase session + Control DB membership.

---

### 3.7 Tasks

#### Backend & Shared Contracts (`[BE]`)
- [x] **BE1 — Shared types, schemas & quantity helper:** Add `InventoryAdjustment*` types to `shared/types/api.ts`; create `shared/schemas/inventory.ts`; update `formatQtySigned` and add `formatQtyDelta` in `shared/utils/quantity.ts`; update & expand `tests/unit/inventory.spec.ts`.
- [x] **BE2 — Schema & migrations:** Add `inventoryAdjustments` and `adjustmentSubmissions` to `core/db/schema.ts`; bump `TENANT_SCHEMA_USER_VERSION` (v5) in `server/db/turso.ts` and `LOCAL_SCHEMA_USER_VERSION` (v5) in `app/local/sync-helpers.ts`; add DDL to `TABLE_DEFINITIONS` in `app/local/worker.ts`; run `bun run db:generate:tenant -- --name create_inventory_adjustments`.
- [x] **BE3 — Adapter RPCs & shared inventory math:** Update `getOnHandMap` and `get_inventory` (`onHandEggs` + `hasAny`) in `server/db/adapter.ts`; implement `list_adjustments`, `create_adjustment`, and `void_adjustment` RPCs with validation & `TM057–TM059` errors; update `core/repositories/inventory.ts`.
- [x] **BE4 — Sync & snapshot support:** Update `shared/schemas/sync.ts`, `shared/constants/sync-errors.ts`, `core/utils/sync-payload.ts`, `server/db/adapter.ts` (`buildChangeLogEntry`, `sync_export_snapshot`, `sync_snapshot`), `app/local/sync-helpers.ts` (`applyRemoteChangesOps`, `summarizeLocalData`, `formatFailedMutation`), and `app/local/worker.ts` (routes + `exportFullSnapshot`/`importFullSnapshot`).
- [x] **BE5 — Nitro API routes & unit tests:** Create `server/api/inventory/adjustments/index.get.ts`, `index.post.ts`, and `[id]/void.post.ts` wrapped in `defineTenantHandler`; add unit tests for adjustment creation, recount math, void reversal, archived-size guard, and `hasAny`.

#### Frontend & Storybook (`[FE]`)
- [x] **FE1 — Copy & composable:** Update `app/utils/inventory-copy.ts` (`negativeNote`, `footnote`, adjustment copy); extend `app/composables/useInventory.ts` to load/create/void adjustments and refresh inventory totals.
- [x] **FE2 — `InventorySizeCard.vue`:** Add `Adjust` quick-action button (hidden for archived sizes with `0` on-hand), emit `adjust`, update `InventorySizeCard.stories.ts`.
- [x] **FE3 — `InventoryAdjustSheet.vue`:** Build `Log loss` / `Recount stock` sheet (`sheetUi(480)` + `useSheetKeyboard`), size picker, `QuantityInput`, soft warning, offline recount notice, live diff preview, validation, and `InventoryAdjustSheet.stories.ts`.
- [x] **FE4 — `InventoryAdjustmentList.vue` & `InventoryAdjustVoidDialog.vue`:** Build responsive history table/cards (`useElementSize`), `Show voided` switch, `Void` confirm dialog, and colocated `*.stories.ts`.
- [x] **FE5 — `app/pages/farm/inventory.vue` & catalog:** Wire `usePrimaryAction` (`Adjust stock`), card quick actions, `InventoryAdjustmentList`, `InventoryAdjustSheet`, and `InventoryAdjustVoidDialog` on `/farm/inventory`; update `.agents/skills/tamago-design-system/references/component-catalog.md`; run `bun run typecheck`, `bun run test:unit`, and targeted Storybook tests.

---

### 3.8 Decisions

1. **Separate `adjustment_submissions` table for idempotency (vs. relying only on outbox UUIDs):** Matches `sale_submissions`, `order_submissions`, and `production_submissions` in `core/db/schema.ts`, guaranteeing safe retries across both direct API calls and outbox replays without duplicate stock adjustments.
2. **`formatQtySigned` parenthesizing compound negatives globally + new `formatQtyDelta`:** Updating `formatQtySigned` globally fixes `-1 tray + 5` → `-(1 tray + 5)` everywhere negative stock appears (Inventory cards, Total card, Dashboard), while `formatQtyDelta` adds the explicit `+` prefix (`+(1 tray + 5)`, `+2 trays`) specifically for adjustment deltas without altering existing on-hand displays.
3. **Joining size metadata on the client via `useFarm().sizeById`:** Keeps `InventoryAdjustment` lean and consistent with `Sale` and `Order` payloads, while still resolving archived sizes cleanly.
4. **No new `tenant_id` column on `inventory_adjustments`:** Matches all other tables in `core/db/schema.ts` because tenancy is enforced by database-per-tenant physical isolation plus `defineTenantHandler` / `TenantDb`.

## 4. Implementation notes (Devs)
- [BE] Implemented BE1–BE5:
  - **Schema & migrations:** Added `inventoryAdjustments` and `adjustmentSubmissions` to `core/db/schema.ts`; generated `server/db/migrations/tenant/0001_create_inventory_adjustments.sql`; bumped `TENANT_SCHEMA_USER_VERSION` to `5` in `server/db/turso.ts` and `LOCAL_SCHEMA_USER_VERSION` to `5` in `app/local/sync-helpers.ts`; added DDL to `TABLE_DEFINITIONS` in `app/local/worker.ts`.
  - **Shared contracts & quantity helper:** Added `InventoryAdjustment*` types to `shared/types/api.ts`; created `shared/schemas/inventory.ts` (using `z.preprocess` for `includeVoided` query string parsing matching `shared/schemas/sales.ts`, rather than `z.coerce.boolean()` which would treat `'false'` as `true`); updated `formatQtySigned` (parenthesizing compound negatives like `-(1 tray + 5)`) and added `formatQtyDelta` in `shared/utils/quantity.ts`.
  - **Adapter, repository & Nitro routes:** Updated `getOnHandMap` and `get_inventory` (`onHandEggs` + `hasAny`) in `server/db/adapter.ts`; implemented `list_adjustments`, `create_adjustment` (with `adjustment_submissions` SHA-256 idempotency, archived zero-stock guard `TM012`, and `TM057–TM059`), and `void_adjustment`; added `listAdjustments`, `createAdjustment`, and `voidAdjustment` to `core/repositories/inventory.ts`; created `server/api/inventory/adjustments/index.get.ts`, `index.post.ts`, and `[id]/void.post.ts` wrapped in `defineTenantHandler`.
  - **Sync & local worker:** Updated `shared/schemas/sync.ts`, `shared/constants/sync-errors.ts` (including `TM057–TM059` and `ADJUSTMENT_META`), `core/utils/sync-payload.ts`, `server/db/adapter.ts` (`buildChangeLogEntry`, `sync_export_snapshot`, `sync_snapshot`), `app/local/sync-helpers.ts` (`applyRemoteChangesOps`, `summarizeLocalData`, `formatFailedMutation`), and `app/local/worker.ts` (adjustment routes with `runSerializedAtomicMutation` + outbox enqueue, plus `exportFullSnapshot`/`importFullSnapshot`).
  - **Tests:** Updated `tests/unit/inventory.spec.ts` and `tests/unit/sync-errors.spec.ts` (24 mutation types in `SYNC_MUTATION_META`); added `tests/unit/inventory-adjustments.spec.ts`.
- [FE] Implemented FE1–FE5:
  - **Copy & composable:** Updated `app/utils/inventory-copy.ts` (`negativeNote`, `footnote`, `eggsCountLabel`, `signedEggsLabel`, and all adjustment/history/void copy); extended `app/composables/useInventory.ts` to load `/api/inventory` + `/api/inventory/adjustments` in parallel, toggle `includeVoided`, create/void adjustments with in-place refresh (`refreshQuietly`) and `useOnHand().invalidate([sizeId])`.
  - **Components & stories:**
    - Updated `app/components/InventorySizeCard.vue` and `app/components/InventorySizeCard.stories.ts` with the `Adjust` quick action (shown on active sizes and archived sizes with `onHandEggs !== 0`; omitted on archived sizes with `onHandEggs === 0`).
    - Created `app/components/InventoryAdjustSheet.vue` (`UModal` + `sheetUi(480)` + `useSheetKeyboard`, `Log loss` / `Recount stock` modes, `SizeChipPicker`, `QuantityInput`, soft warning `UAlert`, offline recount `UAlert`, live delta preview via `formatQtyDelta`, date & `Other`-note validation) and `app/components/InventoryAdjustSheet.stories.ts`.
    - Created `app/components/InventoryAdjustmentList.vue` (`useElementSize` `TABLE_MIN_WIDTH = 720` responsive table/cards, `Show voided` `USwitch`, empty state, voided styling) and `app/components/InventoryAdjustmentList.stories.ts`.
    - Created `app/components/InventoryAdjustVoidDialog.vue` (centered `UModal` with exact stock impact and `Cancel` / `Void adjustment` buttons) and `app/components/InventoryAdjustVoidDialog.stories.ts`.
  - **Page & catalog:** Wired `Adjust stock` header button (rendered inside `showContent` so it stays hidden when `isEmpty` on both mobile and desktop, rather than static `definePageMeta.primaryAction`), card `@adjust`, `InventoryAdjustmentList`, `InventoryAdjustSheet`, `InventoryAdjustVoidDialog`, and success toasts in `app/pages/farm/inventory.vue`; updated `.agents/skills/tamago-design-system/references/component-catalog.md`.

## 5. QA report (QA)
**Verdict:** PASS

### Acceptance Criteria Verification (`AC1`–`AC27`)
- **AC1 ✅** — `good_production - non_voided_sales + non_voided_adjustments` in `server/db/adapter.ts:490-507` (`getOnHandMap`) and `server/db/adapter.ts:987-1006` (`get_inventory`); `-35` Large loss lowering 360 → 325 verified by `tests/unit/inventory-adjustments.spec.ts:227-260` (`InventoryAdjustSheet.stories.ts:73-100` `LogLoss` story submits `-35`).
- **AC2 ✅** — Downward recount `-20` on Medium (300 → 280) verified by `tests/unit/inventory-adjustments.spec.ts:240-261`.
- **AC3 ✅** — Upward recount `+15` on Jumbo (90 → 105) verified by `tests/unit/inventory-adjustments.spec.ts:249-262`.
- **AC4 ✅** — `owedEggs`, `production_days`, and `list_sales` remain unchanged after adjustments; verified by `tests/unit/inventory-adjustments.spec.ts:337-387` and `InventorySizeCard.vue:18-21` (`shortByEggs`).
- **AC5 ✅** — `get_inventory`, `get_on_hand`, and `dashboard` all consume `getOnHandMap` (`server/db/adapter.ts:519,932,1010`), and `useInventory.ts:127-146` invalidates `useOnHand()`; verified by `tests/unit/inventory-adjustments.spec.ts:388-389`. No new Dashboard card added.
- **AC6 ✅** — `INVENTORY_COPY.footnote` in `app/utils/inventory-copy.ts:12` matches exact AC6 copy; verified by `tests/unit/inventory.spec.ts:77`.
- **AC7 ✅** — Header `Adjust stock` button (`app/pages/farm/inventory.vue:124-133`, `openAdjust(null)`) and per-card `Adjust` button (`InventorySizeCard.vue:137-150`, `openAdjust(size.id)`); verified in `InventorySizeCard.stories.ts:34-40`.
- **AC8 ✅** — `InventoryAdjustSheet.vue:243-268` provides `Log loss` and `Recount stock` tabs; each submit creates one flat row.
- **AC9 ✅** — `InventoryAdjustSheet.vue:121-152,329-341` uses `QuantityInput` (`toEggs(..., props.eggsPerTray)`), blocks 0 eggs with `INVENTORY_COPY.validationZeroLoss`, and sets `deltaEggs = -enteredEggs.value` (`line 132`).
- **AC10 ✅** — `InventoryAdjustSheet.vue:114-119,130,144-146,192,353-375` displays current on-hand, live `recountDelta` preview (`formatQtyDelta`), and blocks `recountDelta === 0` with `INVENTORY_COPY.validationZeroRecount`.
- **AC11 ✅** — `InventoryAdjustSheet.vue:56-61,165-173,303-326` offers 4 loss reasons (`damaged`, `spoiled`, `personal_use`, `other`), requires non-empty trimmed notes for `other` (`shared/schemas/inventory.ts:27-30`, `server/db/adapter.ts:1054-1056`), and fixes `reason = 'recount'` in recount mode (`InventoryAdjustSheet.vue:207`).
- **AC12 ✅** — `adjustedOn` defaults to `props.today` (`InventoryAdjustSheet.vue:67,94`), allows backdating, and rejects future dates in UI (`lines 154-163`), Zod (`shared/schemas/inventory.ts:9-11`), and adapter (`server/db/adapter.ts:1047-1049`).
- **AC13 ✅** — Single submit in `InventoryAdjustSheet.vue:195-219` triggers `useInventory.ts:122-132` (`refreshQuietly()` + `onHand.invalidate`), updating cards, totals, and history immediately.
- **AC14 ✅** — `InventoryAdjustmentList.vue:105-286` renders newest-first (`server/db/adapter.ts:1019`) with date, size pill, reason badge, signed `formatQtyDelta` + `signedEggsLabel`, and notes.
- **AC15 ✅** — No edit or delete controls exist in `InventoryAdjustmentList.vue` or API routes; non-voided rows offer `Void` (`lines 199-208,275-283`) opening `InventoryAdjustVoidDialog.vue`.
- **AC16 ✅** — `void_adjustment` (`server/db/adapter.ts:1130-1172`) sets `voidedAt` one-way, keeps row in DB, reverses `deltaEggs` in `getOnHandMap`/`get_inventory`, and hides row from default list (`tests/unit/inventory-adjustments.spec.ts:277-293`).
- **AC17 ✅** — `Show voided` `USwitch` (`InventoryAdjustmentList.vue:74-78`, off by default) reveals voided rows with `Voided` `UBadge` (`icon="i-lucide-ban"`), `opacity-60`, `line-through`, and no `Void` button (`InventoryAdjustmentList.stories.ts:71-80`).
- **AC18 ✅** — `InventoryAdjustmentList.vue:96-101` renders quiet empty state (`INVENTORY_COPY.historyEmpty`); verified by `InventoryAdjustmentList.stories.ts:82-90`.
- **AC19 ✅** — `InventoryAdjustSheet.vue:134-140,344-350` shows `UAlert` (`color="warning"`, `i-lucide-triangle-alert`) when loss exceeds on-hand while keeping submit enabled; true negative stock verified in `tests/unit/inventory-adjustments.spec.ts:296-306`.
- **AC20 ✅** — `InventorySizeCard.vue:13` and `InventoryAdjustSheet.vue:46` filter to `active || onHandEggs !== 0`; adapter enforces `TM012` (`409 conflict`) on archived zero-stock sizes (`server/db/adapter.ts:1087-1092`). Verified by `tests/unit/inventory-adjustments.spec.ts:308-329` and `InventorySizeCard.stories.ts:87-125`.
- **AC21 ✅** — `server/db/adapter.ts:988-991` computes `hasAny` across good production, non-voided sales, and adjustments; `app/pages/farm/inventory.vue:93-106,123-186` hides `Adjust stock`, cards, and history when `!hasAny`. Verified by `tests/unit/inventory-adjustments.spec.ts:202-205`.
- **AC22 ✅** — `app/local/worker.ts:917-940` handles `/api/inventory/adjustments` and `/void` atomically with `runSerializedAtomicMutation` + outbox (`create_adjustment`, `void_adjustment`); sync push/pull/snapshots wired in `shared/schemas/sync.ts`, `core/utils/sync-payload.ts`, `server/db/adapter.ts`, and `app/local/sync-helpers.ts:997-1037` (`tests/unit/inventory-adjustments.spec.ts:390-445`).
- **AC23 ✅** — `InventoryAdjustSheet.vue:294-300` displays `UAlert` (`i-lucide-wifi-off`) in `recount` mode when `isOffline`; verified by `InventoryAdjustSheet.stories.ts` (`RecountOffline`).
- **AC24 ✅** — All Nitro routes (`server/api/inventory/adjustments/index.get.ts`, `index.post.ts`, `[id]/void.post.ts`) wrap with `defineTenantHandler`; cross-tenant isolation verified by `tests/unit/inventory-adjustments.spec.ts:390-420`.
- **AC25 ✅** — `min-h-11` touch targets across `InventorySizeCard`, `InventoryAdjustSheet`, `InventoryAdjustmentList`, `InventoryAdjustVoidDialog`; `QuantityInput` uses `inputmode="numeric"`; `InventoryAdjustmentList` switches to stacked cards below `720px` (`useElementSize`), and `InventoryAdjustmentList.stories.ts:92-98` covers `375px` narrow layout.
- **AC26 ✅** — All conversions route through `shared/utils/quantity.ts` (`toEggs`, `formatQtySigned`, `formatQtyDelta`) using `eggsPerTray`; never hardcoded `30`.
- **AC27 ✅** — Warnings, negative deltas, shortages, and voided badges pair text labels + signs/icons (`i-lucide-triangle-alert`, `i-lucide-trending-up/down`, `i-lucide-ban`, `+`/`-` prefixes).

### Invariant & Code Review Findings
- **Blocking:** None.
- **Should fix (resolved by QA in tests):**
  - `tests/unit/inventory.spec.ts:76-77` still asserted the pre-feature-14 `INVENTORY_COPY.negativeNote` and `INVENTORY_COPY.footnote` strings; updated to match `app/utils/inventory-copy.ts:11-12`.
  - Added unit test coverage in `tests/unit/inventory-adjustments.spec.ts` for AC4/AC5 (`owedEggs`, `production_days`, `list_sales`, `get_on_hand` parity) and AC24 (cross-tenant isolation).
- **Notes:**
  - `server/api/inventory/adjustments/*` all use `defineTenantHandler`, `validateInput`, and `TenantDb.rpc` with zero PII in logs or URLs.
  - `shared/utils/quantity.ts:51-70` (`formatQtySigned` and `formatQtyDelta`) cleanly parenthesizes compound signed quantities (`-(1 tray + 5)`, `+(1 tray + 5)`).

### Checks & Tests Run
- `bun run test:unit` → **PASS** (102 test files passed, 1335 tests passed; `tests/unit/inventory.spec.ts` 12/12, `tests/unit/inventory-adjustments.spec.ts` 12/12).
- `bun run typecheck` → **PASS** (`nuxt typecheck` exited 0).
- `bun run check:build` → **PASS** (`check:build OK: no secret key material in .output.`).
- `bunx vitest run --project storybook app/components/InventorySizeCard.stories.ts app/components/InventoryAdjustSheet.stories.ts app/components/InventoryAdjustmentList.stories.ts app/components/InventoryAdjustVoidDialog.stories.ts` → **PASS** (4 story files passed, 17 tests passed in headless Chromium).
