import { getQuery } from 'h3'
import { adminInviteRequestsQuerySchema } from '../../../../shared/schemas/invite-requests'
import { listInviteRequests } from '../../../repositories/invite-requests'
import { apiError, zodFields } from '../../../utils/errors'
import { defineAdminHandler } from '../../../utils/handlers'

export default defineAdminHandler(async (event) => {
  const rawQuery = getQuery(event)
  const parsed = adminInviteRequestsQuerySchema.safeParse(rawQuery)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawQuery))
  }

  return await listInviteRequests(parsed.data)
})
