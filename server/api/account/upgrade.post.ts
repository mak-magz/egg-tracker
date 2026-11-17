import { readBody } from 'h3'
import { z } from 'zod'
import {
  claimInviteCode,
  finalizeInviteCodeRedemption,
  releaseInviteCode,
} from '../../repositories/invite-codes'
import { findMembershipWithFarm } from '../../repositories/memberships'
import { provisionTenantFarm } from '../../services/provision'
import { apiError, zodFields } from '../../utils/errors'
import { defineAuthedHandler } from '../../utils/handlers'
import { assertRateLimit, getRateLimitClientKey } from '../../utils/rate-limit'

const upgradeAccountSchema = z.object({
  farmName: z.string().trim().min(1, 'Farm name is required').max(100, 'Farm name must be 100 characters or less'),
  currency: z.string().trim().length(3).optional(),
  eggsPerTray: z.number().int().min(1).max(100).optional(),
  inviteCode: z.string().trim().max(64).optional(),
})

export default defineAuthedHandler(async (event, ctx) => {
  assertRateLimit(getRateLimitClientKey(event, 'account-upgrade', ctx.userId), 5, 15 * 60 * 1000)

  const rawBody = await readBody(event)
  const parsed = upgradeAccountSchema.safeParse(rawBody)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawBody))
  }

  const { farmName, currency, eggsPerTray, inviteCode } = parsed.data

  try {
    // Step 1: If user already has an active farm membership, return it idempotently
    const existing = await findMembershipWithFarm(ctx.userId)
    if (existing) {
      return {
        farm: existing.farm,
      }
    }

    // Step 2: Require verified email before provisioning cloud tenant
    if (ctx.emailVerified !== true) {
      throw apiError(403, 'forbidden', 'Please verify your email address before activating cloud sync.')
    }

    // Step 3: Validate & atomically claim invite code before provisioning
    if (!inviteCode?.trim()) {
      throw apiError(403, 'forbidden', 'An invite code is required to activate cloud sync.')
    }

    const claimed = await claimInviteCode(inviteCode, ctx.email, ctx.userId)
    try {
      await provisionTenantFarm({
        farmName,
        currency,
        eggsPerTray,
        ownerEmail: ctx.email,
        ownerUid: ctx.userId,
        tier: 'premium',
      })
    }
    catch (provisionErr) {
      await releaseInviteCode(claimed.inviteId).catch(() => {})
      throw provisionErr
    }

    return await finalizeInviteCodeRedemption(claimed.inviteId, ctx.userId)
  }
  catch (err) {
    const code = (err as { code?: string })?.code ?? 'unknown'
    const name = (err as { name?: string })?.name ?? 'Error'
    console.error(`[upgrade] provisioning failed (${name} ${code})`)
    throw err
  }
})
