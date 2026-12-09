import { getRouterParam, readBody } from 'h3'
import { adminIssueInviteRequestSchema } from '../../../../../shared/schemas/invite-requests'
import { issueInviteForRequest } from '../../../../repositories/invite-requests'
import { apiError, zodFields } from '../../../../utils/errors'
import { defineAdminHandler } from '../../../../utils/handlers'

export default defineAdminHandler(async (event, admin) => {
  const id = getRouterParam(event, 'id')?.trim()
  if (!id) {
    throw apiError(400, 'validation_failed')
  }

  const rawBody = (await readBody(event).catch(() => undefined)) ?? {}
  const parsed = adminIssueInviteRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawBody))
  }

  return await issueInviteForRequest(id, {
    operatorEmail: admin.email,
    expiresInDays: parsed.data.expiresInDays,
    note: parsed.data.note,
  })
})
