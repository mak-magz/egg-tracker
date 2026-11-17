import { getRouterParam } from 'h3'
import { z } from 'zod'
import { revokeInviteCode } from '../../../repositories/invite-codes'
import { apiError } from '../../../utils/errors'
import { defineAdminHandler } from '../../../utils/handlers'

const idSchema = z.string().uuid()

export default defineAdminHandler(async (event, admin) => {
  const id = getRouterParam(event, 'id')
  const parsed = idSchema.safeParse(id)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', { id: 'Invalid invite code ID' })
  }

  return await revokeInviteCode(parsed.data, admin.email)
})
