import { readBody } from 'h3'
import { z } from 'zod'
import { verifyInviteCode } from '../../repositories/invite-codes'
import { findMembershipWithFarm } from '../../repositories/memberships'
import { apiError, zodFields } from '../../utils/errors'
import { defineAuthedHandler } from '../../utils/handlers'
import { assertRateLimit, getRateLimitClientKey } from '../../utils/rate-limit'

const verifyInviteSchema = z.object({
  inviteCode: z.string().trim().min(1, 'Invite code is required').max(64),
})

export default defineAuthedHandler(async (event, ctx) => {
  assertRateLimit(getRateLimitClientKey(event, 'verify-invite', ctx.userId), 10, 15 * 60 * 1000)

  const rawBody = await readBody(event)
  const parsed = verifyInviteSchema.safeParse(rawBody)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawBody))
  }

  const existing = await findMembershipWithFarm(ctx.userId)
  if (existing) {
    return {
      valid: true,
      alreadyProvisioned: true,
    }
  }

  return await verifyInviteCode(parsed.data.inviteCode, ctx.email)
})
