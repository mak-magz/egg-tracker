// POST /api/inventory/adjustments/:id/void (docs/features/14-inventory-adjustments.md §3.4)
import { getRouterParams } from 'h3'
import { adjustmentIdParamsSchema } from '../../../../../shared/schemas/inventory'
import type { VoidAdjustmentResponse } from '../../../../../shared/types/api'
import { voidAdjustment } from '../../../../repositories/inventory'
import { validateInput } from '../../../../utils/errors'
import { defineTenantHandler } from '../../../../utils/handlers'

export default defineTenantHandler(async (event, ctx): Promise<VoidAdjustmentResponse> => {
  const { id } = validateInput(adjustmentIdParamsSchema, getRouterParams(event, { decode: true }))
  return voidAdjustment(ctx.db, id)
})
