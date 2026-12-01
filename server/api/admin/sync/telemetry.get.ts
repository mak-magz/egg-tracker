import { getQuery } from 'h3'
import { z } from 'zod'
import { getFleetSyncTelemetry } from '../../../repositories/admin-sync'
import { apiError, zodFields } from '../../../utils/errors'
import { defineAdminHandler } from '../../../utils/handlers'

const syncTelemetryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export default defineAdminHandler(async (event) => {
  const rawQuery = getQuery(event)
  const parsed = syncTelemetryQuerySchema.safeParse(rawQuery)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawQuery))
  }

  return await getFleetSyncTelemetry(parsed.data)
})
