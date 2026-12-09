// POST /api/inventory/adjustments (docs/features/14-inventory-adjustments.md §3.4)
import { readBody } from 'h3'
import { createAdjustmentSchema } from '../../../../shared/schemas/inventory'
import type { CreateAdjustmentResponse } from '../../../../shared/types/api'
import { createAdjustment } from '../../../repositories/inventory'
import { validateInput } from '../../../utils/errors'
import { defineTenantHandler } from '../../../utils/handlers'

export default defineTenantHandler(async (event, ctx): Promise<CreateAdjustmentResponse> => {
  const body = validateInput(createAdjustmentSchema, await readBody(event))
  return createAdjustment(ctx.db, body)
})
