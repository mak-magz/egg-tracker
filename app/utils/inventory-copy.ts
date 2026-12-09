// UI copy for the Inventory screen (feature 06 §2.5 "Copy", feature 14 §2.5 "Copy Table").
// One place, so every part says the same thing.

import { formatQtyDelta } from '#shared/utils/quantity'

export const INVENTORY_COPY = {
  title: 'Inventory',
  totalTitle: 'Total on hand',
  owedTotal: 'Owed on open orders',
  owedSize: 'Owed on orders',
  inactiveBadge: 'Inactive size',
  shortBy: (qty: string) => `Short by ${qty}`,
  negativeNote: 'Stock is below zero — check logged production, sales, or adjustments',
  footnote: 'On hand is good eggs produced minus eggs sold, plus or minus stock adjustments. Owed eggs are shown for information and are not taken off.',
  emptyTitle: 'No inventory yet',
  emptyBody: 'Log production to see stock.',
  emptyAction: 'Go to Production',
  errorTitle: 'Couldn\'t load your stock.',
  errorBody: 'Check your connection and try again.',
  retry: 'Retry',
  groupLabel: (name: string, qty: string) => `${name}, ${qty} on hand`,
  totalGroupLabel: (qty: string) => `Total on hand, ${qty}`,

  // Feature 14: Inventory adjustments
  adjustStock: 'Adjust stock',
  adjustCard: 'Adjust',
  sheetTitle: 'Adjust stock',
  modeLoss: 'Log loss',
  modeRecount: 'Recount stock',
  sizeLabel: 'Size',
  currentlyOnHand: (qty: string, eggs: string) => `Currently on hand: ${qty} (${eggs})`,
  reasonLabel: 'Reason',
  reasons: {
    damaged: 'Damaged',
    spoiled: 'Spoiled',
    personal_use: 'Personal use',
    other: 'Other',
    recount: 'Recount',
  },
  lossQuantityLabel: 'Lost quantity',
  recountQuantityLabel: 'Actual physical count',
  softWarning: (qty: string, size: string, after: string) =>
    `This is more than the ${qty} currently on hand. Saving will bring ${size} to ${after}.`,
  offlineRecountNotice: 'You\'re offline. This recount is calculated against this device\'s current stock.',
  recountDeltaLabel: 'Adjustment',
  recountNoChange: 'No change from current stock',
  dateLabel: 'Date',
  notesOptional: 'Notes (optional)',
  notesRequired: 'Notes (required)',
  notesPlaceholder: 'Add a short note...',
  saveLoss: 'Save loss',
  saveRecount: 'Save recount',
  cancel: 'Cancel',
  validationZeroLoss: 'Enter at least 1 egg.',
  validationRecountRequired: 'Enter the physical count you measured.',
  validationZeroRecount: 'Count matches current stock — nothing to adjust.',
  validationFutureDate: 'Date cannot be in the future.',
  validationOtherNote: 'Add a short note explaining this loss.',
  validationSizeRequired: 'Select a size.',
  saveFailed: 'Couldn\'t save adjustment. Try again.',
  toastLoss: 'Loss logged',
  toastRecount: 'Recount saved',
  toastVoided: 'Adjustment voided',

  // Adjustment history & void dialog
  historyTitle: 'Adjustment history',
  showVoided: 'Show voided',
  voidedBadge: 'Voided',
  voidButton: 'Void',
  historyEmpty: 'No stock adjustments yet.',
  historyEmptyActiveOnly: 'No active adjustments. Turn on Show voided to see voided entries.',
  historyTableCaption: 'Stock adjustment history',
  headerDate: 'Date',
  headerSize: 'Size',
  headerReason: 'Reason',
  headerAdjustment: 'Adjustment',
  headerNotes: 'Notes',
  headerAction: 'Action',
  voidDialogTitle: 'Void adjustment?',
  voidDialogNoUndo: 'This cannot be undone.',
  voidDialogConfirm: 'Void adjustment',
  voidDialogFailed: 'Couldn\'t void adjustment. Try again.',
  voidDialogImpactAdd: (eggsLabel: string, sizeName: string) =>
    `This will add ${eggsLabel} back to ${sizeName} on hand.`,
  voidDialogImpactRemove: (eggsLabel: string, sizeName: string) =>
    `This will remove ${eggsLabel} from ${sizeName} on hand.`,
} as const

/** "360 eggs on hand" / "1 egg on hand" / "-60 eggs on hand" (AC2, AC13). Whole numbers only. */
export function eggsOnHandLine(eggs: number, locale?: string): string {
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(eggs)
  return `${n} ${Math.abs(eggs) === 1 ? 'egg' : 'eggs'} on hand`
}

/** "35 eggs" / "1 egg" */
export function eggsCountLabel(eggs: number, locale?: string): string {
  const abs = Math.abs(eggs)
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(abs)
  return `${n} ${abs === 1 ? 'egg' : 'eggs'}`
}

/** "+15 eggs" / "-35 eggs" / "0 eggs" */
export function signedEggsLabel(eggs: number, locale?: string): string {
  if (eggs === 0) return eggsCountLabel(0, locale)
  const sign = eggs > 0 ? '+' : '-'
  return `${sign}${eggsCountLabel(eggs, locale)}`
}

export interface DeltaParts {
  primary: string
  eggs: string | null
}

/**
 * Formats a stock-adjustment delta into its tray-first representation and, when at least one full tray
 * is involved, the raw signed egg count (avoiding `-4 eggs | -4 eggs` when only loose eggs changed).
 */
export function formatDeltaParts(deltaEggs: number, eggsPerTray: number, locale?: string): DeltaParts {
  const primary = formatQtyDelta(deltaEggs, eggsPerTray, locale)
  if (Math.abs(deltaEggs) < eggsPerTray) return { primary, eggs: null }
  return { primary, eggs: signedEggsLabel(deltaEggs, locale) }
}
