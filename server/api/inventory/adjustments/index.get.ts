// GET /api/inventory/adjustments?includeVoided=true|false (docs/features/14-inventory-adjustments.md §3.4)
import { getQuery } from 'h3'
import { listAdjustmentsQuerySchema } from '../../../../shared/schemas/inventory'
import type { ListAdjustmentsResponse } from '../../../../shared/types/api'
import { listAdjustments } from '../../../repositories/inventory'
import { validateInput } from '../../../utils/errors'
import { defineTenantHandler } from '../../../utils/handlers'

export default defineTenantHandler(async (event, ctx): Promise<ListAdjustmentsResponse> => {
  const query = validateInput(listAdjustmentsQuerySchema, getQuery(event))
  return listAdjustments(ctx.db, { includeVoided: query.includeVoided })
})
