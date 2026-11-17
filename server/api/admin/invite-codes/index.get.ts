import { listInviteCodes } from '../../../repositories/invite-codes'
import { defineAdminHandler } from '../../../utils/handlers'

export default defineAdminHandler(async () => {
  const inviteCodes = await listInviteCodes()
  return { inviteCodes }
})
