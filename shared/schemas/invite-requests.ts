import { z } from 'zod'

export const publicInviteRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .email('Enter a valid email address.')
    .max(254, 'Enter a valid email address.')
    .transform(v => v.toLowerCase()),
  farmName: z
    .string()
    .trim()
    .max(120, 'Farm name must be 120 characters or less.')
    .optional()
    .transform(v => (v && v.length > 0 ? v : undefined)),
  /** Hidden honeypot field; legitimate browsers leave this empty */
  website: z.string().max(200).optional(),
})

export const adminInviteRequestsQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'issued', 'dismissed']).default('pending'),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const adminIssueInviteRequestSchema = z.object({
  expiresInDays: z.number().int().min(1).max(365).optional().default(14),
  note: z.string().trim().max(500).optional(),
})
