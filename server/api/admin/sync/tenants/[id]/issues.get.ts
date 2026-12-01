import { getQuery, getRouterParam } from 'h3'
import { z } from 'zod'
import { getTenantSyncIssues } from '../../../../../repositories/admin-sync'
import { apiError, zodFields } from '../../../../../utils/errors'
import { defineAdminHandler } from '../../../../../utils/handlers'

const syncIssuesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export default defineAdminHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw apiError(400, 'validation_failed')

  const rawQuery = getQuery(event)
  const parsed = syncIssuesQuerySchema.safeParse(rawQuery)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawQuery))
  }

  return await getTenantSyncIssues(id, parsed.data)
})
