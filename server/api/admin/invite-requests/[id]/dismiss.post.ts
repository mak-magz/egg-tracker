import { getRouterParam } from 'h3'
import { dismissInviteRequest } from '../../../../repositories/invite-requests'
import { apiError } from '../../../../utils/errors'
import { defineAdminHandler } from '../../../../utils/handlers'

export default defineAdminHandler(async (event, admin) => {
  const id = getRouterParam(event, 'id')?.trim()
  if (!id) {
    throw apiError(400, 'validation_failed')
  }

  return await dismissInviteRequest(id, admin.email)
})
