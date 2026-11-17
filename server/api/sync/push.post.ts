import { readBody } from 'h3'
import { syncPushRequestSchema } from '../../../shared/schemas/sync'
import { applySyncPush } from '../../repositories/sync'
import { apiError, zodFields } from '../../utils/errors'
import { defineTenantHandler } from '../../utils/handlers'

export default defineTenantHandler(async (event, ctx) => {
  const rawBody = await readBody(event)
  const parsed = syncPushRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawBody))
  }

  const result = await applySyncPush(ctx.db, parsed.data)
  return result
})
