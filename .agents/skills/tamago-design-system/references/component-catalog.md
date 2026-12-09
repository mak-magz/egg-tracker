# Tamago Built Component & Copy Catalog

Check this catalog before proposing new components in **§2.5 UX design** or **§3 Technical design** — reuse existing primitives whenever possible. Every component below has a colocated `*.stories.ts` file.

## 1. Shell, Auth & Cross-Cutting (`app/components/`)

| Component | Purpose & UX Pattern |
|---|---|
| `AppLogo.vue` | Golden Yolk vector egg brand mark (`dev` / `farm` badge sits beside wordmark in `default.vue`). |
| `AppBottomTabs.vue` | `< 768px` fixed bottom bar: 4 primary tabs (`Home`, `Production`, `Orders`, `Sales`) + `More` trigger. |
| `AppMoreSheet.vue` | `< 768px` bottom sheet opened by `More` tab (`Inventory`, `Clients`, `Settings`). |
| `AppAccountMenu.vue` / `AppAccountSummary.vue` | Top-bar avatar menu & sidebar footer account summary + Sign out. |
| `AuthCard.vue` / `AuthBanner.vue` / `PasswordInput.vue` | Centered `rounded-2xl` auth card, inline status/error alert banner, show/hide password input. |
| `QuantityInput.vue` | Canonical **two-field Trays + Loose** control (`inputmode="numeric"`, `size="xl"` / ≥44px targets), converting via `shared/utils/quantity.ts` and tenant `eggs_per_tray`. |
| `SizeChipPicker.vue` | Touch-friendly size selector chips ordered by farm size sort order with stable `colorSlot` dots. |
| `ClientPicker.vue` | Searchable active-client picker with inline `+ New client` creation trigger (`ClientFormOverlay.vue`). |
| `ConfirmDiscardDialog.vue` | Prompts before closing a dirty form sheet/dialog (`Discard changes?`). |
| `UpgradeModal.vue` | Shown when a Free-tier farm hits a Pro-gated limit or cloud-sync action. |

## 2. Offline-First & Sync (`app/components/`)

| Component | Purpose & UX Pattern |
|---|---|
| `SyncStatusPill.vue` | Top-bar / sidebar sync status pill + popover (`Cloud synced`, `Syncing...`, `Offline`, `{N} saved offline`, `{N} sync issue(s)`). |
| `SyncConflictsModal.vue` | Resolves/inspects sync issues surfaced by `SyncStatusPill` or the shell conflict banner. |
| `OpfsLockOverlay.vue` | Full-screen blocking state when another browser tab holds the exclusive OPFS SQLite lock. |
| `ConfirmReplaceLocalDialog.vue` | Guards against overwriting unsynced local OPFS data when switching accounts/farms on a shared device (`useLocalReplaceGuard`). |

## 3. Domain Screens (`app/components/`)

- **Dashboard (`/farm`)**: `DashboardProductionTrend.vue` (7-day stacked/series trend card).
- **Production (`/farm/production`)**: `ProductionFilters.vue`, `ProductionDayCard.vue` (expandable day summary with size + reject breakdown), `ProductionTrendChart.vue`, `ProductionForm.vue` + `ProductionFormOverlay.vue` (`sheetUi(520)`), `ProductionDeleteDialog.vue`.
- **Orders (`/farm/orders`)**: `OrdersToolbar.vue`, `OrdersList.vue`, `OrderStatusBadge.vue`, `OrderStatusControl.vue`, `OrderProgress.vue`, `OrderRowMenu.vue`, `OrderDetail.vue` (`detailUi()`), `OrderDeliveriesList.vue`, `OrderForm.vue` + `OrderFormOverlay.vue`, `DeliverOrderDialog.vue` (`sheetUi(480)`), `CloseShortDialog.vue`, `CancelOrderDialog.vue`.
- **Sales & Invoices (`/farm/sales`, `/farm/sales/[id]/invoice`)**: `SalesToolbar.vue`, `SalesList.vue`, `SaleTypeBadge.vue`, `SaleVoidedBadge.vue`, `FromOrderLink.vue`, `SaleRowMenu.vue` (`Edit`, `Print invoice`, `Void sale`), `SaleDetail.vue` (`detailUi()`), `SaleLineCard.vue`, `SaleForm.vue` + `SaleFormOverlay.vue` (`sheetUi(640)`), `SaleVoidDialog.vue`, `StockShortfallDialog.vue`, `InvoiceSheet.vue` (`layouts/invoice.vue`).
- **Inventory (`/farm/inventory`)**: `InventoryTotalCard.vue` (total on-hand + informational `Owed on open orders`), `InventorySizeCard.vue` (per-size on-hand, `Short by`, `Inactive size` badge, `Adjust` quick action), `InventoryAdjustSheet.vue` (`sheetUi(480)` + `useSheetKeyboard`, `Log loss` / `Recount stock` modes), `InventoryAdjustmentList.vue` (`useElementSize` table/cards + `Show voided` switch), `InventoryAdjustVoidDialog.vue` (centered `UModal` void confirmation).
- **Clients (`/farm/clients`)**: `ClientsToolbar.vue`, `ClientsList.vue`, `ClientStatusBadge.vue`, `ClientRowMenu.vue`, `ClientForm.vue` + `ClientFormOverlay.vue` (`sheetUi(420)`).
- **Settings (`/farm/settings`)**: `SettingsSection.vue`, `SizesManager.vue`, `SizeRow.vue`, `SizeNameForm.vue`, `ArchiveSizeDialog.vue`, `ArchivedSizesCard.vue`.
- **Public Landing (`/`, `/pricing`, `/privacy`, `/terms`)**: `layouts/landing.vue`, `landing/InviteRequestForm.vue` (public email + optional farm name form with Zod validation, honeypot, `429` & offline/error states), `landing/LandingPhonePreview.vue` (interactive barnside Log Production phone preview for Hero simulator).

## 4. Platform Admin Console (`app/components/admin/`)

- **Shell & Guard**: `AdminNavShell.vue`, `AdminAccessDenied.vue`, `AdminTablePagination.vue` (`UPagination` + `Showing X–Y of Z` + `Rows per page`, responsive stack below `md`).
- **Tabs**: `AdminOverviewTab.vue`, `AdminTenantsTab.vue` (Farms + Invite Codes), `AdminInviteRequestsTab.vue` (Cloud Sync invite requests queue with status filters, search, one-click issue & dismiss), `AdminUsersTab.vue`, `AdminAuditLogsTab.vue`, `AdminSyncTelemetryTab.vue`, `AdminMigrationsTab.vue`.
- **Modals & Drawers**: `AdminTenantProvisionModal.vue`, `AdminTenantDrawer.vue`, `AdminUserTransferModal.vue`, `AdminSyncInspectorDrawer.vue`, `AdminInviteCodeReadyModal.vue` (`sheetUi(480)` post-issuance code + Copy + `mailto:` modal).

## 5. UX Composables & Copy Modules

- **Overlay & form ergonomics**: `app/utils/sheet-ui.ts` (`sheetUi`, `detailUi`), `useSheetKeyboard.ts` (lifts mobile bottom sheets above virtual keyboard via `--sheet-kb`), `useDetailStack.ts` (layered detail-to-form transitions without URL PII), `useSubmitValidation.ts`, `usePrimaryAction.ts`.
- **Centralized copy modules (`app/utils/*-copy.ts`)**: `production-copy.ts`, `order-copy.ts`, `sale-copy.ts`, `inventory-copy.ts`, `invoice-copy.ts`, `client-copy.ts`, `size-copy.ts`. Match their terse, plain-spoken phrasing when drafting new copy.
