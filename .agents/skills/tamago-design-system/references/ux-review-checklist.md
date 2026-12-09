# UX Review & Storybook Audit Checklist

Follow this rubric when invoked to review built screens (`app/pages/`, `app/components/`) or Storybook stories (`*.stories.ts`).

## 1. Evidence Gathering

1. **Read the contract**: Check the feature doc's **§2 Acceptance criteria** and **§2.5 UX design**, plus `docs/design/source/template.html` if the screen is drawn there.
2. **Inspect source & stories**: Read the `.vue` component(s), colocated `*.stories.ts` file(s), and copy helpers (`app/utils/*-copy.ts`).
3. **Use Storybook MCP when available**: If the `storybook` MCP server is active, call `stories-find-by-component` / `docs-show-story` / `stories-preview` to inspect rendered component variants across default, empty, error, and narrow states.

## 2. Eight-Point UX Audit Rubric

1. **Entry Speed & Tap Budget (Farm Hot Path)**
   - Count taps from screen entry to saved record. Are defaults doing the work (today's local date, client's usual price, preserved active filters)?
   - Are zero/blank size rows ignored cleanly on multi-size forms instead of forcing manual deletion?
2. **Mobile (`~375px`) Ergonomics & Keyboard Behavior**
   - No horizontal overflow (`min-w-0`, wrapping pills, stacked cards below `md`).
   - Every interactive tap target on `< 768px` is **≥ 44×44px** (`size="xl"` with `py-2.5` or `min-h-11`).
   - Overlays use `sheetUi(width)` / `detailUi()` + `useSheetKeyboard` so virtual keyboards never cover the active input or primary Save button.
   - Numeric fields set `inputmode="numeric"` and display figures with `tabular-nums`.
3. **Domain Units, Copy & Privacy**
   - Quantities show and accept **Trays + Loose** (`QuantityInput.vue` / `shared/utils/quantity.ts`) — never raw egg counts where the owner thinks in trays, and never hardcoded `30`.
   - Prices route through `formatPrice` (`₱` default).
   - Terminology matches current model: Orders have lifecycle statuses; Sales have **no** `pending`/`complete` status (only `Voided` when `voided_at` is set); Inventory shows `Owed on open orders` without subtracting from on-hand stock.
   - **Zero PII in URLs**: Client names and phone numbers never appear in route paths, query strings, or browser titles.
4. **Nuxt UI v4 & Theme Fidelity**
   - Uses real Nuxt UI v4 primitives (`UFormField`, `UModal`, `UTable`, `UPagination`, `USelect`, `UAlert`, `UBadge`) — zero v3 leftovers (`UFormGroup`, `UDivider`, raw `gray-*` classes).
   - Uses semantic tokens (`text-default`, `text-muted`, `bg-elevated`, `border-muted`).
   - Size indicators use `sizeColor(slot)` (`app/utils/size-colors.ts`); `text-error` red is reserved strictly for rejects and errors.
5. **Offline-First vs Online States**
   - `/farm/*` screens work against local OPFS without blocking spinners on routine reads/saves, surface validation inline (`useSubmitValidation`), and respect `SyncStatusPill` / `SyncConflictsModal`.
   - `/admin/*` and `/api/account/*` screens show `USkeleton` on initial load, keep layout stable (`opacity-60` / disabled pagination) during refetches, hide pagination on `total === 0` (never `"Showing 1–0 of 0"`), and render an inline `UAlert` with `Retry` on server failure.
6. ** Sunlight Contrast & Accessibility**
   - Readable contrast in bright outdoor light mode (`amber-600` primary, `slate` text hierarchy) and dark mode (`amber-400`).
   - Every input has an accessible label; status badges pair text/icon with color; animations respect `motion-reduce:*`.
7. **Confirmation Discipline**
   - No nag dialogs on routine saves or Reversible edits. Confirmations appear **only** on dirty-form discard (`ConfirmDiscardDialog`) or irreversible/high-impact mutations (voiding sales, cancelling/closing short orders, replacing local data, destructive admin actions).
8. **Storybook Coverage**
   - Colocated `*.stories.ts` exists and covers default, empty, validation/error, and mobile/narrow states.

## 3. Output Format

Group findings by impact, each with `file:line`, concrete user scenario, and recommended fix:
- **P0 — Entry Blocker / Data Risk / PII Leak**: Breaks mobile entry at 375px, loses user input, misleads stock/order math, or leaks client PII.
- **P1 — Speed / Ergonomics / State Gap**: Extra unnecessary taps, `< 44px` targets, missing empty/error/offline state, or v3/raw-color drift.
- **P2 — Visual & Copy Polish**: Alignment, wording consistency with `*-copy.ts`, or missing story variant.
