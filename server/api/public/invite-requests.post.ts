import { readBody } from 'h3'
import { publicInviteRequestSchema } from '../../../shared/schemas/invite-requests'
import { submitPublicInviteRequest } from '../../repositories/invite-requests'
import { apiError, zodFields } from '../../utils/errors'
import { definePublicHandler } from '../../utils/handlers'
import { assertRateLimit, getRateLimitClientKey } from '../../utils/rate-limit'

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000
const IP_MAX_REQUESTS = 5
const EMAIL_MAX_REQUESTS = 3

export default definePublicHandler(async (event) => {
  assertRateLimit(
    getRateLimitClientKey(event, 'invite-req-ip'),
    IP_MAX_REQUESTS,
    RATE_LIMIT_WINDOW_MS,
  )

  const rawBody = await readBody(event).catch(() => undefined)
  const parsed = publicInviteRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawBody))
  }

  assertRateLimit(
    getRateLimitClientKey(event, 'invite-req-email', parsed.data.email),
    EMAIL_MAX_REQUESTS,
    RATE_LIMIT_WINDOW_MS,
  )

  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return { ok: true as const }
  }

  return await submitPublicInviteRequest({
    email: parsed.data.email,
    farmName: parsed.data.farmName,
  })
})
