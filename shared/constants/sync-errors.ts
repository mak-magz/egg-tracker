// Shared sync rejection descriptors, mutation-entity metadata, and outbox error classification rules.
// Isomorphic: imported by Nitro server code (server/db/adapter.ts, server/repositories/admin-sync.ts)
// and the browser SQLite WASM worker/client helpers (app/local/sync-helpers.ts).

export type SyncRejectionErrorCode = 'conflict' | 'not_found' | 'validation_failed'

export type SyncEntityType = 'orders' | 'sales' | 'production' | 'sizes' | 'clients' | 'farm_settings' | 'inventory_adjustments'

export interface SyncRejectionDescriptor {
  readonly errorCode: SyncRejectionErrorCode
  readonly reason: string | null
  readonly errorMessage: string
}

export interface SyncMutationMeta {
  readonly entityType: SyncEntityType
  readonly refPrefix: string
  readonly idKeys: readonly string[]
  readonly staticRef?: string
}

export interface OutboxErrorRule {
  readonly codes?: readonly string[]
  readonly substrings?: readonly string[]
  readonly errorCode: string
  readonly errorMessage: string
  readonly preferCleanText?: boolean
}

export const SYNC_REJECTION_DEFAULT: SyncRejectionDescriptor = {
  errorCode: 'conflict',
  reason: null,
  errorMessage: 'Mutation rejected by server validation.',
}

export const SYNC_REJECTION_VALIDATION_FALLBACK: SyncRejectionDescriptor = {
  errorCode: 'validation_failed',
  reason: 'validation_failed',
  errorMessage: 'Input validation failed.',
}

const NOT_FOUND_DESCRIPTOR: SyncRejectionDescriptor = {
  errorCode: 'not_found',
  reason: 'not_found',
  errorMessage: 'Referenced record was not found.',
}

const HAS_DELIVERY_DESCRIPTOR: SyncRejectionDescriptor = {
  errorCode: 'conflict',
  reason: 'has_delivery',
  errorMessage: 'Order cannot be altered because deliveries have been recorded.',
}

const SALE_LOCKED_DESCRIPTOR: SyncRejectionDescriptor = {
  errorCode: 'conflict',
  reason: 'sale_locked',
  errorMessage: 'Linked delivery or order record is locked.',
}

export const SYNC_REJECTION_BY_TM_CODE: Readonly<Record<string, SyncRejectionDescriptor>> = {
  TM001: {
    errorCode: 'validation_failed',
    reason: 'invalid_size',
    errorMessage: 'Selected egg size was not found or has been archived.',
  },
  TM002: {
    errorCode: 'validation_failed',
    reason: 'future_date',
    errorMessage: 'Date cannot be in the future.',
  },
  TM003: {
    errorCode: 'not_found',
    reason: 'not_found',
    errorMessage: 'No production record exists for that date.',
  },
  TM004: {
    errorCode: 'validation_failed',
    reason: 'empty_entry',
    errorMessage: 'Enter at least one tray, loose egg, or reject.',
  },
  TM007: {
    errorCode: 'validation_failed',
    reason: 'quantity_out_of_range',
    errorMessage: 'Entered egg quantity exceeds the allowed limit.',
  },
  TM008: {
    errorCode: 'validation_failed',
    reason: 'invalid_name',
    errorMessage: 'Egg size name is invalid or too long.',
  },
  TM009: {
    errorCode: 'conflict',
    reason: 'duplicate_name',
    errorMessage: 'An egg size with this name already exists.',
  },
  TM010: {
    errorCode: 'conflict',
    reason: 'last_active_size',
    errorMessage: 'A farm must keep at least one active egg size.',
  },
  TM011: NOT_FOUND_DESCRIPTOR,
  TM012: {
    errorCode: 'conflict',
    reason: 'archived_size',
    errorMessage: 'Archived egg size cannot be modified.',
  },
  TM014: {
    errorCode: 'validation_failed',
    reason: 'invalid_reorder',
    errorMessage: 'Egg size sort order list is invalid or incomplete.',
  },
  TM015: {
    errorCode: 'conflict',
    reason: 'limit_reached',
    errorMessage: 'Maximum number of egg sizes for this farm has been reached.',
  },
  TM017: {
    errorCode: 'validation_failed',
    reason: 'invalid_name',
    errorMessage: 'Client name is required and must be within allowed length.',
  },
  TM018: {
    errorCode: 'validation_failed',
    reason: 'invalid_phone',
    errorMessage: 'Client phone number format or length is invalid.',
  },
  TM019: {
    errorCode: 'validation_failed',
    reason: 'invalid_price',
    errorMessage: 'Default price must be above 0 and within valid decimals.',
  },
  TM020: {
    errorCode: 'conflict',
    reason: 'duplicate_name',
    errorMessage: 'A client with this name already exists.',
  },
  TM021: {
    errorCode: 'conflict',
    reason: 'limit_reached',
    errorMessage: 'Maximum number of active clients for this farm has been reached.',
  },
  TM022: {
    errorCode: 'conflict',
    reason: 'client_changed',
    errorMessage: 'Client details were updated on another device.',
  },
  TM023: NOT_FOUND_DESCRIPTOR,
  TM027: NOT_FOUND_DESCRIPTOR,
  TM028: {
    errorCode: 'validation_failed',
    reason: 'invalid_line_count',
    errorMessage: 'A sale or order must have between 1 and 20 lines.',
  },
  TM029: {
    errorCode: 'validation_failed',
    reason: 'duplicate_size',
    errorMessage: 'An egg size cannot appear more than once.',
  },
  TM030: {
    errorCode: 'validation_failed',
    reason: 'eggs_out_of_range',
    errorMessage: 'Egg count per line must be between 1 and 100,000.',
  },
  TM031: {
    errorCode: 'validation_failed',
    reason: 'invalid_price',
    errorMessage: 'Price per tray must be above 0 and within valid decimals.',
  },
  TM032: {
    errorCode: 'validation_failed',
    reason: 'invalid_client',
    errorMessage: 'A delivery requires an active client.',
  },
  TM033: {
    errorCode: 'validation_failed',
    reason: 'invalid_size',
    errorMessage: 'Selected egg size on line was not found or has been archived.',
  },
  TM036: {
    errorCode: 'conflict',
    reason: 'sale_changed',
    errorMessage: 'Sale record was updated on another device.',
  },
  TM037: {
    errorCode: 'conflict',
    reason: 'insufficient_stock',
    errorMessage: 'Insufficient stock on hand to fulfill this sale.',
  },
  TM043: {
    errorCode: 'conflict',
    reason: 'already_voided',
    errorMessage: 'This sale has already been voided.',
  },
  TM044: NOT_FOUND_DESCRIPTOR,
  TM045: {
    errorCode: 'conflict',
    reason: 'order_changed',
    errorMessage: 'Order was updated on another device.',
  },
  TM046: {
    errorCode: 'conflict',
    reason: 'order_closed',
    errorMessage: 'Order has already been closed or cancelled.',
  },
  TM047: HAS_DELIVERY_DESCRIPTOR,
  TM048: {
    errorCode: 'conflict',
    reason: 'not_partial',
    errorMessage: 'Order is not in partially fulfilled state.',
  },
  TM049: HAS_DELIVERY_DESCRIPTOR,
  TM050: {
    errorCode: 'conflict',
    reason: 'over_delivery',
    errorMessage: 'Delivery eggs exceed the remaining quantity on the order.',
  },
  TM051: SALE_LOCKED_DESCRIPTOR,
  TM052: {
    errorCode: 'conflict',
    reason: 'not_on_order',
    errorMessage: 'Egg size is not part of this order.',
  },
  TM053: SALE_LOCKED_DESCRIPTOR,
  TM055: {
    errorCode: 'conflict',
    reason: 'date_conflict',
    errorMessage: 'Delivery date cannot be earlier than the order date.',
  },
  TM057: {
    errorCode: 'validation_failed',
    reason: 'invalid_adjustment',
    errorMessage: 'Adjustment quantity or reason is invalid.',
  },
  TM058: {
    errorCode: 'validation_failed',
    reason: 'notes_required',
    errorMessage: 'Add a short note explaining this loss.',
  },
  TM059: NOT_FOUND_DESCRIPTOR,
}

const ORDER_META: SyncMutationMeta = {
  entityType: 'orders',
  refPrefix: 'order',
  idKeys: ['p_order_id', 'orderId', 'id'],
}

const SALE_META: SyncMutationMeta = {
  entityType: 'sales',
  refPrefix: 'sale',
  idKeys: ['p_sale_id', 'saleId', 'id'],
}

const PRODUCTION_META: SyncMutationMeta = {
  entityType: 'production',
  refPrefix: 'day',
  idKeys: ['p_day', 'day', 'date', 'producedOn'],
}

const SIZE_META: SyncMutationMeta = {
  entityType: 'sizes',
  refPrefix: 'size',
  idKeys: ['p_size_id', 'sizeId', 'id'],
}

const CLIENT_META: SyncMutationMeta = {
  entityType: 'clients',
  refPrefix: 'client',
  idKeys: ['p_client_id', 'clientId', 'id'],
}

const FARM_SETTINGS_META: SyncMutationMeta = {
  entityType: 'farm_settings',
  refPrefix: 'farm',
  idKeys: [],
  staticRef: 'farm:default',
}

const ADJUSTMENT_META: SyncMutationMeta = {
  entityType: 'inventory_adjustments',
  refPrefix: 'adjustment',
  idKeys: ['p_adjustment_id', 'adjustmentId', 'id'],
}

export const SYNC_MUTATION_META: Readonly<Record<string, SyncMutationMeta>> = {
  create_order: ORDER_META,
  update_order: ORDER_META,
  set_order_status: ORDER_META,
  cancel_order: ORDER_META,
  close_order: ORDER_META,
  deliver_order: ORDER_META,
  create_sale: SALE_META,
  update_sale: SALE_META,
  void_sale: SALE_META,
  log_production: PRODUCTION_META,
  replace_production_day: PRODUCTION_META,
  delete_production_day: PRODUCTION_META,
  add_size: SIZE_META,
  rename_size: SIZE_META,
  archive_size: SIZE_META,
  restore_size: SIZE_META,
  reorder_sizes: SIZE_META,
  add_client: CLIENT_META,
  update_client: CLIENT_META,
  archive_client: CLIENT_META,
  restore_client: CLIENT_META,
  update_farm_settings: FARM_SETTINGS_META,
  create_adjustment: ADJUSTMENT_META,
  void_adjustment: ADJUSTMENT_META,
}

export function resolveSyncRejectionDescriptor(code: string): SyncRejectionDescriptor {
  const exact = SYNC_REJECTION_BY_TM_CODE[code]
  if (exact) return exact
  if (code.startsWith('TM00')) return SYNC_REJECTION_VALIDATION_FALLBACK
  return SYNC_REJECTION_DEFAULT
}

export function resolveSyncEntityRef(mutationType: string, payload: unknown): string {
  const meta = SYNC_MUTATION_META[mutationType]
  if (!meta) return 'unknown'
  if (meta.staticRef) return meta.staticRef

  const record = (payload && typeof payload === 'object') ? (payload as Record<string, unknown>) : {}
  for (const key of meta.idKeys) {
    const val = record[key]
    if (val !== undefined && val !== null && val !== '') {
      return `${meta.refPrefix}:${String(val)}`
    }
  }
  return `${meta.refPrefix}:unknown`
}

export const OUTBOX_ERROR_RULES: readonly OutboxErrorRule[] = [
  {
    codes: ['TM020'],
    substrings: ['customer with this name already exists', 'client with this name already exists'],
    errorCode: 'duplicate_client',
    errorMessage: 'A client with this name already exists in the cloud. Two clients cannot share the same name.',
  },
  {
    codes: ['TM009'],
    substrings: ['egg size with this name already exists'],
    errorCode: 'duplicate_size',
    errorMessage: 'An egg size with this name already exists in the cloud.',
  },
  {
    codes: ['TM037'],
    substrings: ['insufficient stock', 'shortfall'],
    errorCode: 'insufficient_stock',
    errorMessage: 'Not enough eggs in stock in the cloud to record this sale or delivery.',
  },
  {
    codes: ['TM022', 'TM036', 'TM045'],
    substrings: ['were updated', 'was updated', 'stale version'],
    errorCode: 'stale_version',
    errorMessage: 'This record was updated on another device. Discard your copy or review the latest cloud data.',
  },
  {
    codes: ['TM043'],
    substrings: ['already been voided'],
    errorCode: 'already_voided',
    errorMessage: 'This sale has already been voided in the cloud.',
  },
  {
    codes: ['TM048'],
    substrings: ['partially fulfilled state'],
    errorCode: 'order_close_short_invalid',
    errorMessage: 'Only partially fulfilled orders can be closed short.',
  },
  {
    codes: ['TM046'],
    substrings: [
      'already been closed',
      'closed or cancelled',
      'order closed',
      'order is closed',
      'order cancelled',
      'order is cancelled',
      'order fulfilled',
      'order is fulfilled',
    ],
    errorCode: 'order_closed',
    errorMessage: 'Order was already closed, fulfilled, or cancelled on another device.',
  },
  {
    codes: ['TM047', 'TM049'],
    substrings: ['deliveries have been recorded'],
    errorCode: 'order_has_deliveries',
    errorMessage: 'Order cannot be altered because deliveries have already been recorded.',
  },
  {
    codes: ['TM050'],
    substrings: ['exceed the remaining quantity', 'over delivery', 'over_delivered'],
    errorCode: 'over_delivered',
    errorMessage: 'Delivery quantity exceeds what remains open on this order.',
  },
  {
    codes: ['TM051', 'TM053'],
    substrings: ['record is locked'],
    errorCode: 'linked_record_locked',
    errorMessage: 'Linked order or delivery lines are locked after delivery and cannot be modified.',
  },
  {
    codes: ['TM052'],
    substrings: ['not part of this order'],
    errorCode: 'size_not_in_order',
    errorMessage: 'Selected egg size is not part of this order in the cloud.',
  },
  {
    codes: ['TM055'],
    substrings: ['earlier than the order date', 'before orderdate', 'date_conflict'],
    errorCode: 'date_conflict',
    errorMessage: 'Delivery date cannot be earlier than the order date.',
  },
  {
    codes: ['TM010'],
    substrings: ['at least one active egg size'],
    errorCode: 'last_active_size',
    errorMessage: 'A farm must keep at least one active egg size.',
  },
  {
    codes: ['TM015', 'TM021'],
    substrings: ['maximum number'],
    errorCode: 'limit_reached',
    errorMessage: 'Farm item limit has been reached.',
    preferCleanText: true,
  },
  {
    codes: ['TM011', 'TM023', 'TM027', 'TM044', 'TM003', 'TM059'],
    substrings: ['not found', 'no production record', 'unknown size', 'unknown client', 'unknown sale', 'unknown order', 'unknown record'],
    errorCode: 'not_found',
    errorMessage: 'The referenced record could not be found in the cloud.',
  },
]

export const OUTBOX_VALIDATION_CODES: ReadonlySet<string> = new Set([
  'TM001', 'TM002', 'TM004', 'TM005', 'TM006', 'TM007', 'TM008',
  'TM012', 'TM014', 'TM017', 'TM018', 'TM019',
  'TM028', 'TM029', 'TM030', 'TM031', 'TM032', 'TM033',
  'TM057', 'TM058',
])

export const OUTBOX_VALIDATION_MESSAGE_BY_CODE: Readonly<Record<string, string>> = {
  TM002: 'Production date cannot be in the future.',
  TM004: 'Production entry must include at least one egg or reject.',
  TM007: 'Egg count is out of allowable range.',
  TM008: 'Egg size name is invalid.',
  TM017: 'Client name is invalid.',
  TM018: 'Client phone number is invalid.',
  TM019: 'Default price per tray is invalid.',
  TM028: 'Sale or order must have between 1 and 20 size lines.',
  TM029: 'Each egg size can only appear once per sale or order.',
  TM030: 'Egg quantity on a line is out of range.',
  TM031: 'Price per tray is invalid.',
  TM032: 'Delivery requires an active, available client.',
  TM033: 'Selected egg size is not available or has been archived.',
  TM057: 'Adjustment quantity or reason is invalid.',
  TM058: 'Add a short note explaining this loss.',
}

export const OUTBOX_DUPLICATE_RULE: OutboxErrorRule = {
  codes: ['TM016', 'TM024'],
  substrings: ['duplicate', 'tm016', 'tm024'],
  errorCode: 'duplicate_record',
  errorMessage: 'A record with this name or number already exists in the cloud.',
}

export const GENERIC_SYNC_REJECTION_TEXTS: ReadonlySet<string> = new Set([
  SYNC_REJECTION_VALIDATION_FALLBACK.errorMessage.toLowerCase(),
  'input validation failed',
  'validation failed',
  'rejected',
  SYNC_REJECTION_DEFAULT.errorMessage.toLowerCase(),
  'mutation rejected by server validation',
])

export const OUTBOX_DEFAULT_ERROR = {
  errorCode: 'sync_rejected',
  errorMessage: 'Cloud rejected this change during sync.',
} as const
