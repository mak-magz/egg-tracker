import { getQuery } from 'h3'
import { z } from 'zod'
import { listInviteCodes } from '../../../repositories/invite-codes'
import { apiError, zodFields } from '../../../utils/errors'
import { defineAdminHandler } from '../../../utils/handlers'

const inviteCodesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(['all', 'active', 'redeemed', 'revoked']).default('all'),
})

export default defineAdminHandler(async (event) => {
  const rawQuery = getQuery(event)
  const parsed = inviteCodesQuerySchema.safeParse(rawQuery)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawQuery))
  }

  return await listInviteCodes(parsed.data)
})
