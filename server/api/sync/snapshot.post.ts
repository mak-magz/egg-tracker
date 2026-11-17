import { readBody } from 'h3'
import { normalizeFarmSnapshot } from '../../../core/utils/sync-payload'
import { farmSnapshotSchema } from '../../../shared/schemas/sync'
import { applyFarmSnapshot } from '../../repositories/sync'
import { apiError, zodFields } from '../../utils/errors'
import { defineTenantHandler } from '../../utils/handlers'

export { farmSnapshotSchema }

export default defineTenantHandler(async (event, ctx) => {
  const rawBody = await readBody(event)
  const normalized = normalizeFarmSnapshot(rawBody)
  const parsed = farmSnapshotSchema.safeParse(normalized)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawBody))
  }

  const result = await applyFarmSnapshot(ctx.db, parsed.data)
  return result
})
