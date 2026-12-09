import { z } from 'zod'
import { compareIsoDates, isIsoDate, maxLoggableDate } from '../utils/local-date'

const MAX_FUTURE_SKEW_MS = 24 * 60 * 60 * 1000
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/
const CALENDAR_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function isValidCalendarDate(val: string): boolean {
  if (!CALENDAR_DATE_RE.test(val)) return false
  const ms = Date.parse(`${val}T00:00:00Z`)
  if (!Number.isFinite(ms)) return false
  return new Date(ms).toISOString().slice(0, 10) === val
}

const idStringSchema = z.string().trim().min(1).max(128)
const deviceIdSchema = z.string().trim().min(1).max(64)
const calendarDateSchema = z.string().refine(isValidCalendarDate, {
  message: 'Expected valid YYYY-MM-DD date',
})
const isoTimestampSchema = z.string().refine((val) => {
  if (!ISO_TIMESTAMP_RE.test(val)) return false
  const parsedMs = Date.parse(val)
  if (!Number.isFinite(parsedMs)) return false
  return parsedMs <= Date.now() + MAX_FUTURE_SKEW_MS
}, {
  message: 'Expected valid ISO 8601 timestamp not more than 24 hours in the future',
})

const boundedEggsSchema = z.number().int().min(0).max(10_000_000)
const lineEggsSchema = z.number().int().min(1).max(100_000)
const snapshotLineEggsSchema = z.number().int().min(1).max(10_000_000)
const positivePriceSchema = z.number().finite().positive().max(1_000_000)
const nullablePriceSchema = positivePriceSchema.nullable().optional()
const versionSchema = z.number().int().min(1).max(1_000_000)
const seqNumberSchema = z.union([
  z.number().int().min(1).max(10_000_000),
  z.string().trim().min(1).max(64),
])

const orderStatusSchema = z.enum([
  'requested',
  'confirmed',
  'ready',
  'partially_fulfilled',
  'fulfilled',
  'cancelled',
])

export const farmSnapshotSchema = z.object({
  deviceId: deviceIdSchema.default('D1'),
  farmSettings: z.object({
    name: z.string().trim().min(1).max(100).optional(),
    eggsPerTray: z.number().int().min(1).max(100).optional(),
    currency: z.string().trim().length(3).optional(),
  }).optional(),
  sizes: z.array(z.object({
    id: idStringSchema,
    name: z.string().trim().min(1).max(200),
    sortOrder: z.number().int().min(0).max(1000),
    colorSlot: z.number().int().min(0).max(1000),
    archivedAt: z.string().max(64).nullable().optional(),
    defaultPrice: nullablePriceSchema,
  })).max(200).optional().default([]),
  clients: z.array(z.object({
    id: idStringSchema,
    name: z.string().trim().min(1).max(200),
    phone: z.string().max(64).nullable().optional(),
    defaultPrice: nullablePriceSchema,
    archivedAt: z.string().max(64).nullable().optional(),
    version: versionSchema.optional().default(1),
  })).max(5000).optional().default([]),
  production: z.array(z.object({
    id: idStringSchema,
    producedOn: calendarDateSchema,
    sizeId: idStringSchema.nullable().optional(),
    quality: z.enum(['good', 'reject']),
    eggs: boundedEggsSchema,
  })).max(10_000).optional().default([]),
  productionSubmissions: z.array(z.object({
    id: idStringSchema,
    producedOn: calendarDateSchema,
    hadBefore: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional().default(false),
  })).max(10_000).optional().default([]),
  orders: z.array(z.object({
    id: idStringSchema,
    orderNumber: seqNumberSchema,
    clientId: idStringSchema,
    orderDate: calendarDateSchema,
    wantedBy: calendarDateSchema.nullable().optional(),
    status: orderStatusSchema.default('requested'),
    cancelledAt: z.string().max(64).nullable().optional(),
    closedShortAt: z.string().max(64).nullable().optional(),
    convertedFromSaleNumber: z.union([z.number().int().min(1).max(10_000_000), z.string().max(64)]).nullable().optional(),
    version: versionSchema.optional().default(1),
  })).max(5000).optional().default([]),
  orderLines: z.array(z.object({
    orderId: idStringSchema,
    sizeId: idStringSchema,
    eggs: snapshotLineEggsSchema,
    pricePerTray: positivePriceSchema,
    lineTotal: z.number().finite().min(0).max(1_000_000_000),
    droppedEggs: z.number().int().min(0).max(10_000_000).optional().default(0),
  })).max(20_000).optional().default([]),
  sales: z.array(z.object({
    id: idStringSchema,
    saleNumber: seqNumberSchema,
    clientId: idStringSchema.nullable().optional(),
    type: z.enum(['delivery', 'on_site']),
    saleDate: calendarDateSchema,
    orderId: idStringSchema.nullable().optional(),
    orderNumber: z.union([z.number().int().min(1).max(10_000_000), z.string().max(64)]).nullable().optional(),
    version: versionSchema.optional().default(1),
    voidedAt: z.string().max(64).nullable().optional(),
  })).max(5000).optional().default([]),
  saleLines: z.array(z.object({
    saleId: idStringSchema,
    sizeId: idStringSchema,
    eggs: snapshotLineEggsSchema,
    pricePerTray: positivePriceSchema,
    lineTotal: z.number().finite().min(0).max(1_000_000_000),
  })).max(20_000).optional().default([]),
  inventoryAdjustments: z.array(z.object({
    id: idStringSchema,
    adjustedOn: calendarDateSchema.refine(
      d => isIsoDate(d) && compareIsoDates(d, maxLoggableDate(new Date())) <= 0,
      { message: 'Date cannot be in the future.' },
    ),
    sizeId: idStringSchema,
    deltaEggs: z.number().int().min(-1_000_000).max(1_000_000).refine(n => n !== 0),
    reason: z.enum(['damaged', 'spoiled', 'personal_use', 'other', 'recount']),
    notes: z.string().max(500).nullable().optional(),
    voidedAt: z.string().max(64).nullable().optional(),
    createdAt: z.string().max(64).optional(),
    updatedAt: z.string().max(64).optional(),
  }).refine(
    a => a.reason === 'recount' || a.deltaEggs < 0,
    { message: 'Loss adjustments must be negative.' },
  ).refine(
    a => a.reason !== 'other' || Boolean(a.notes && a.notes.trim().length > 0),
    { message: 'Add a short note explaining this loss.' },
  )).max(20_000).optional().default([]),
  adjustmentSubmissions: z.array(z.object({
    id: idStringSchema,
    adjustmentId: idStringSchema,
    payloadHash: z.string().trim().min(1).max(128),
  })).max(20_000).optional().default([]),
  localCounters: z.array(z.object({
    id: idStringSchema,
    nextNumber: z.number().int().min(1).max(10_000_000),
  })).max(50).optional().default([]),
})

const lineWithPriceInputSchema = z.object({
  sizeId: idStringSchema,
  eggs: lineEggsSchema,
  pricePerTray: positivePriceSchema,
})

const lineEggsOnlyInputSchema = z.object({
  sizeId: idStringSchema,
  eggs: lineEggsSchema,
})

const productionMutationPayloadSchema = z.object({
  id: idStringSchema.optional(),
  submissionId: idStringSchema.optional(),
  date: calendarDateSchema.optional(),
  day: calendarDateSchema.optional(),
  good: z.array(z.object({
    sizeId: idStringSchema,
    eggs: boundedEggsSchema,
  })).max(200).optional(),
  sizeIds: z.array(idStringSchema).max(200).optional(),
  eggs: z.array(boundedEggsSchema).max(200).optional(),
  rejects: boundedEggsSchema.nullable().optional(),
}).refine(p => Boolean(p.date || p.day), {
  message: 'Production date is required',
}).refine(p => Array.isArray(p.good) || (Array.isArray(p.sizeIds) && Array.isArray(p.eggs) && p.sizeIds.length === p.eggs.length), {
  message: 'Production quantities are required',
})

const deleteProductionDayPayloadSchema = z.object({
  date: calendarDateSchema.optional(),
  day: calendarDateSchema.optional(),
}).refine(p => Boolean(p.date || p.day), {
  message: 'Production date is required',
})

const saleMutationPayloadSchema = z.object({
  id: idStringSchema.optional(),
  saleId: idStringSchema.optional(),
  sale_id: idStringSchema.optional(),
  submissionId: idStringSchema.optional(),
  type: z.enum(['delivery', 'on_site']),
  saleDate: calendarDateSchema,
  clientId: idStringSchema.nullable().optional(),
  version: versionSchema.optional(),
  saleNumber: seqNumberSchema.optional(),
  confirmShortfall: z.boolean().optional(),
  lines: z.array(lineWithPriceInputSchema).min(1).max(20).optional(),
  sizeIds: z.array(idStringSchema).min(1).max(20).optional(),
  eggs: z.array(lineEggsSchema).min(1).max(20).optional(),
  prices: z.array(positivePriceSchema).min(1).max(20).optional(),
}).refine(
  p => Boolean(p.lines) || (Boolean(p.sizeIds && p.eggs && p.prices) && p.sizeIds!.length === p.eggs!.length && p.sizeIds!.length === p.prices!.length),
  { message: 'Sale lines are required and arrays must match length' },
)

const createSalePayloadSchema = saleMutationPayloadSchema.refine(
  p => Boolean(p.id || p.saleId || p.sale_id || p.submissionId),
  { message: 'Sale or submission ID is required' },
)

const updateSalePayloadSchema = saleMutationPayloadSchema.refine(
  p => Boolean(p.id || p.saleId || p.sale_id),
  { message: 'Sale ID is required' },
)

const voidSalePayloadSchema = z.object({
  id: idStringSchema.optional(),
  saleId: idStringSchema.optional(),
  version: versionSchema.optional(),
}).refine(p => Boolean(p.id || p.saleId), { message: 'Sale ID is required' })

const orderMutationPayloadSchema = z.object({
  id: idStringSchema.optional(),
  orderId: idStringSchema.optional(),
  submissionId: idStringSchema.optional(),
  clientId: idStringSchema,
  orderDate: calendarDateSchema,
  wantedBy: calendarDateSchema.nullable().optional(),
  version: versionSchema.optional(),
  orderNumber: seqNumberSchema.optional(),
  lines: z.array(lineWithPriceInputSchema).min(1).max(20).optional(),
  sizeIds: z.array(idStringSchema).min(1).max(20).optional(),
  eggs: z.array(lineEggsSchema).min(1).max(20).optional(),
  prices: z.array(positivePriceSchema).min(1).max(20).optional(),
}).refine(
  p => Boolean(p.lines) || (Boolean(p.sizeIds && p.eggs && p.prices) && p.sizeIds!.length === p.eggs!.length && p.sizeIds!.length === p.prices!.length),
  { message: 'Order lines are required and arrays must match length' },
)

const createOrderPayloadSchema = orderMutationPayloadSchema.refine(
  p => Boolean(p.id || p.orderId || p.submissionId),
  { message: 'Order or submission ID is required' },
)

const updateOrderPayloadSchema = orderMutationPayloadSchema.refine(
  p => Boolean(p.id || p.orderId),
  { message: 'Order ID is required' },
)

const orderIdOnlyPayloadSchema = z.object({
  id: idStringSchema.optional(),
  orderId: idStringSchema.optional(),
}).refine(p => Boolean(p.id || p.orderId), { message: 'Order ID is required' })

const closeOrderPayloadSchema = z.object({
  id: idStringSchema.optional(),
  orderId: idStringSchema.optional(),
  version: versionSchema.optional(),
}).refine(p => Boolean(p.id || p.orderId), { message: 'Order ID is required' })

const setOrderStatusPayloadSchema = z.object({
  id: idStringSchema.optional(),
  orderId: idStringSchema.optional(),
  status: z.enum(['requested', 'confirmed', 'ready']),
}).refine(p => Boolean(p.id || p.orderId), { message: 'Order ID is required' })

const deliverOrderPayloadSchema = z.object({
  id: idStringSchema.optional(),
  orderId: idStringSchema.optional(),
  submissionId: idStringSchema,
  deliveredDate: calendarDateSchema.optional(),
  date: calendarDateSchema.optional(),
  saleId: idStringSchema.optional(),
  sale_id: idStringSchema.optional(),
  saleNumber: seqNumberSchema.optional(),
  confirmShortfall: z.boolean().optional(),
  lines: z.array(lineEggsOnlyInputSchema).min(1).max(20).optional(),
  sizeIds: z.array(idStringSchema).min(1).max(20).optional(),
  eggs: z.array(lineEggsSchema).min(1).max(20).optional(),
}).refine(p => Boolean(p.id || p.orderId), {
  message: 'Order ID is required',
}).refine(p => Boolean(p.deliveredDate || p.date), {
  message: 'Delivered date is required',
}).refine(
  p => Boolean(p.lines) || (Boolean(p.sizeIds && p.eggs) && p.sizeIds!.length === p.eggs!.length),
  { message: 'Delivery lines are required and arrays must match length' },
)

const addClientPayloadSchema = z.object({
  id: idStringSchema.optional(),
  clientId: idStringSchema.optional(),
  submissionId: idStringSchema.optional(),
  name: z.string().trim().min(1).max(200),
  phone: z.string().max(64).nullable().optional(),
  defaultPrice: nullablePriceSchema,
  version: versionSchema.optional(),
}).refine(p => Boolean(p.id || p.clientId || p.submissionId), { message: 'Client or submission ID is required' })

const updateClientPayloadSchema = z.object({
  id: idStringSchema.optional(),
  clientId: idStringSchema.optional(),
  name: z.string().trim().min(1).max(200),
  phone: z.string().max(64).nullable().optional(),
  defaultPrice: nullablePriceSchema,
  version: versionSchema.optional(),
}).refine(p => Boolean(p.id || p.clientId), { message: 'Client ID is required' })

const clientIdOnlyPayloadSchema = z.object({
  id: idStringSchema.optional(),
  clientId: idStringSchema.optional(),
}).refine(p => Boolean(p.id || p.clientId), { message: 'Client ID is required' })

const addSizePayloadSchema = z.object({
  id: idStringSchema.optional(),
  sizeId: idStringSchema.optional(),
  submissionId: idStringSchema.optional(),
  name: z.string().trim().min(1).max(200),
  defaultPrice: nullablePriceSchema,
}).refine(p => Boolean(p.id || p.sizeId || p.submissionId), { message: 'Size or submission ID is required' })

const renameSizePayloadSchema = z.object({
  id: idStringSchema.optional(),
  sizeId: idStringSchema.optional(),
  name: z.string().trim().min(1).max(200),
  defaultPrice: nullablePriceSchema,
}).refine(p => Boolean(p.id || p.sizeId), { message: 'Size ID is required' })

const sizeIdOnlyPayloadSchema = z.object({
  id: idStringSchema.optional(),
  sizeId: idStringSchema.optional(),
}).refine(p => Boolean(p.id || p.sizeId), { message: 'Size ID is required' })

const reorderSizesPayloadSchema = z.object({
  order: z.array(idStringSchema).min(1).max(200).optional(),
  sizeIds: z.array(idStringSchema).min(1).max(200).optional(),
}).refine(p => Boolean(p.order || p.sizeIds), { message: 'Size order array is required' })

const updateFarmSettingsPayloadSchema = z.object({
  farmName: z.string().trim().min(1).max(100).optional(),
  name: z.string().trim().min(1).max(100).optional(),
  eggsPerTray: z.number().int().min(1).max(100).optional(),
  currency: z.string().trim().length(3).optional(),
}).refine(
  p => Boolean(p.farmName || p.name || p.eggsPerTray !== undefined || p.currency),
  { message: 'At least one farm setting field is required' },
)

const createAdjustmentPayloadSchema = z.object({
  id: idStringSchema.optional(),
  adjustmentId: idStringSchema.optional(),
  submissionId: idStringSchema.optional(),
  adjustedOn: calendarDateSchema,
  sizeId: idStringSchema,
  deltaEggs: z.number().int().min(-1_000_000).max(1_000_000).refine(n => n !== 0, 'Adjustment cannot be zero.'),
  reason: z.enum(['damaged', 'spoiled', 'personal_use', 'other', 'recount']),
  notes: z.string().trim().max(500).nullable().optional(),
}).refine(
  p => Boolean(p.id || p.adjustmentId || p.submissionId),
  { message: 'Adjustment or submission ID is required' },
).refine(
  p => p.reason !== 'other' || Boolean(p.notes && p.notes.trim().length > 0),
  { message: 'Add a short note explaining this loss.' },
).refine(
  p => p.reason === 'recount' || p.deltaEggs < 0,
  { message: 'Loss adjustments must be negative.' },
)

const voidAdjustmentPayloadSchema = z.object({
  id: idStringSchema.optional(),
  adjustmentId: idStringSchema.optional(),
}).refine(p => Boolean(p.id || p.adjustmentId), { message: 'Adjustment ID is required' })

function mutationOption<TType extends string, TPayload extends z.ZodTypeAny>(type: TType, payload: TPayload) {
  return z.object({
    id: idStringSchema,
    deviceId: deviceIdSchema.optional(),
    type: z.literal(type),
    occurredAt: isoTimestampSchema,
    payload,
  })
}

export const syncPushMutationSchema = z.discriminatedUnion('type', [
  mutationOption('log_production', productionMutationPayloadSchema),
  mutationOption('replace_production_day', productionMutationPayloadSchema),
  mutationOption('delete_production_day', deleteProductionDayPayloadSchema),
  mutationOption('create_sale', createSalePayloadSchema),
  mutationOption('update_sale', updateSalePayloadSchema),
  mutationOption('void_sale', voidSalePayloadSchema),
  mutationOption('create_order', createOrderPayloadSchema),
  mutationOption('update_order', updateOrderPayloadSchema),
  mutationOption('cancel_order', orderIdOnlyPayloadSchema),
  mutationOption('close_order', closeOrderPayloadSchema),
  mutationOption('set_order_status', setOrderStatusPayloadSchema),
  mutationOption('deliver_order', deliverOrderPayloadSchema),
  mutationOption('add_client', addClientPayloadSchema),
  mutationOption('update_client', updateClientPayloadSchema),
  mutationOption('archive_client', clientIdOnlyPayloadSchema),
  mutationOption('restore_client', clientIdOnlyPayloadSchema),
  mutationOption('add_size', addSizePayloadSchema),
  mutationOption('rename_size', renameSizePayloadSchema),
  mutationOption('archive_size', sizeIdOnlyPayloadSchema),
  mutationOption('restore_size', sizeIdOnlyPayloadSchema),
  mutationOption('reorder_sizes', reorderSizesPayloadSchema),
  mutationOption('update_farm_settings', updateFarmSettingsPayloadSchema),
  mutationOption('create_adjustment', createAdjustmentPayloadSchema),
  mutationOption('void_adjustment', voidAdjustmentPayloadSchema),
])

export const syncPushRequestSchema = z.object({
  deviceId: deviceIdSchema,
  mutations: z.array(syncPushMutationSchema).max(100),
})

export type FarmSnapshotInput = z.infer<typeof farmSnapshotSchema>
export type SyncPushRequestInput = z.infer<typeof syncPushRequestSchema>
export type SyncPushMutationInput = z.infer<typeof syncPushMutationSchema>
