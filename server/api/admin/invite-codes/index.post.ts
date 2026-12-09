import { readBody } from 'h3'
import { z } from 'zod'
import { createInviteCode } from '../../../repositories/invite-codes'
import { apiError, zodFields } from '../../../utils/errors'
import { defineAdminHandler } from '../../../utils/handlers'

const createInviteCodeSchema = z.object({
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
  note: z.string().trim().max(500, 'Note must be 500 characters or less').optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
})

export default defineAdminHandler(async (event, admin) => {
  const rawBody = await readBody(event)
  const parsed = createInviteCodeSchema.safeParse(rawBody)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawBody))
  }

  const inviteCode = await createInviteCode({
    email: parsed.data.email || undefined,
    note: parsed.data.note || undefined,
    expiresInDays: parsed.data.expiresInDays,
    createdByEmail: admin.email,
  })

  return { inviteCode }
})
