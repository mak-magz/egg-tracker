import { getQuery } from 'h3'
import { z } from 'zod'
import { listAdminTenants } from '../../../repositories/admin-tenants'
import { apiError, zodFields } from '../../../utils/errors'
import { defineAdminHandler } from '../../../utils/handlers'

const tenantsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  tier: z.enum(['all', 'free', 'premium']).default('all'),
})

export default defineAdminHandler(async (event) => {
  const rawQuery = getQuery(event)
  const parsed = tenantsQuerySchema.safeParse(rawQuery)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawQuery))
  }

  return await listAdminTenants(parsed.data)
})
