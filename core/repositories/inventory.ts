// Inventory repository (docs/features/06-inventory.md §3.3 & docs/features/14-inventory-adjustments.md §3.4).
// Called through TenantDb.rpc (p_tenant_id comes from the context). The payload holds egg counts, adjustment
// metadata, and size metadata only, never client data. Logs SQLSTATE only (`[inventory] <scope> <code>`), never an error object.
import { z } from 'zod'
import type {
  CreateAdjustmentRequest,
  CreateAdjustmentResponse,
  InventoryResponse,
  ListAdjustmentsResponse,
  VoidAdjustmentResponse,
} from '../../shared/types/api'
import type { TenantDb } from '../db/tenant-db'
import { apiError } from '../errors'

const inventorySizeSchema = z.object({
  id: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
  colorSlot: z.number().int(),
  active: z.boolean(),
  onHandEggs: z.number().int(),
  owedEggs: z.number().int().min(0),
})

const inventorySchema = z.object({ hasAny: z.boolean(), sizes: z.array(inventorySizeSchema) })

const adjustmentSchema = z.object({
  id: z.string(),
  adjustedOn: z.string(),
  sizeId: z.string(),
  deltaEggs: z.number().int(),
  reason: z.enum(['damaged', 'spoiled', 'personal_use', 'other', 'recount']),
  notes: z.string().nullable(),
  voidedAt: z.string().nullable(),
  createdAt: z.string(),
})

const listAdjustmentsSchema = z.object({
  hasAny: z.boolean(),
  adjustments: z.array(adjustmentSchema),
})

const createAdjustmentResponseSchema = z.object({
  adjustment: adjustmentSchema,
  replayed: z.boolean(),
})

const voidAdjustmentResponseSchema = z.object({
  adjustment: adjustmentSchema,
  changed: z.boolean(),
})

function internalError(scope: string, code?: string | null) {
  console.error(`[inventory] ${scope} ${typeof code === 'string' ? code : 'unknown'}`)
  return apiError(500, 'internal')
}

function mapAdjustmentRpcError(scope: string, code?: string | null) {
  switch (code) {
    case 'TM001':
      return apiError(400, 'validation_failed', { sizeId: 'Selected egg size was not found.' })
    case 'TM002':
      return apiError(400, 'validation_failed', { adjustedOn: 'Date cannot be in the future.' })
    case 'TM005':
      return apiError(400, 'validation_failed', { _form: 'Invalid adjustment request.' })
    case 'TM012':
      return apiError(409, 'conflict', { sizeId: 'Archived egg size with zero stock cannot be adjusted.' })
    case 'TM038':
      return apiError(409, 'conflict', { _form: 'This submission was already used for a different adjustment.' })
    case 'TM057':
      return apiError(400, 'validation_failed', { deltaEggs: 'Adjustment quantity or reason is invalid.' })
    case 'TM058':
      return apiError(400, 'validation_failed', { notes: 'Add a short note explaining this loss.' })
    case 'TM059':
      return apiError(404, 'not_found')
    default:
      return internalError(scope, code)
  }
}

/** The Inventory screen payload. TM006 (tenant mismatch) and an unexpected shape are both 500 internal. */
export async function getInventory(db: TenantDb): Promise<InventoryResponse> {
  const { data, error } = await db.rpc('get_inventory', {})
  if (error) throw internalError('get_inventory', error.code)
  const parsed = inventorySchema.safeParse(data)
  if (!parsed.success) throw internalError('unexpected get_inventory result')
  return parsed.data
}

export async function listAdjustments(
  db: TenantDb,
  opts?: { includeVoided?: boolean },
): Promise<ListAdjustmentsResponse> {
  const { data, error } = await db.rpc('list_adjustments', {
    p_include_voided: Boolean(opts?.includeVoided),
  })
  if (error) throw internalError('list_adjustments', error.code)
  const parsed = listAdjustmentsSchema.safeParse(data)
  if (!parsed.success) throw internalError('unexpected list_adjustments result')
  return parsed.data
}

export async function createAdjustment(
  db: TenantDb,
  input: CreateAdjustmentRequest,
): Promise<CreateAdjustmentResponse> {
  const { data, error } = await db.rpc('create_adjustment', {
    p_submission_id: input.submissionId,
    p_adjusted_on: input.adjustedOn,
    p_size_id: input.sizeId,
    p_delta_eggs: input.deltaEggs,
    p_reason: input.reason,
    p_notes: input.notes ?? null,
  })
  if (error) throw mapAdjustmentRpcError('create_adjustment', error.code)
  const parsed = createAdjustmentResponseSchema.safeParse(data)
  if (!parsed.success) throw internalError('unexpected create_adjustment result')
  return parsed.data
}

export async function voidAdjustment(
  db: TenantDb,
  id: string,
): Promise<VoidAdjustmentResponse> {
  const { data, error } = await db.rpc('void_adjustment', {
    p_adjustment_id: id,
  })
  if (error) throw mapAdjustmentRpcError('void_adjustment', error.code)
  const parsed = voidAdjustmentResponseSchema.safeParse(data)
  if (!parsed.success) throw internalError('unexpected void_adjustment result')
  return parsed.data
}
