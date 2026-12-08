// Inventory adjustment API schemas (zod 4), docs/features/14-inventory-adjustments.md §3.3.
import { z } from 'zod'
import { compareIsoDates, isIsoDate, maxLoggableDate } from '../utils/local-date'

const adjustedOnSchema = z
  .string({ error: 'Date is required.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Date must be YYYY-MM-DD.' })
  .refine(isIsoDate, { error: 'Date must be a valid calendar date.', abort: true })
  .refine(d => compareIsoDates(d, maxLoggableDate(new Date())) <= 0, {
    error: 'Date cannot be in the future.',
  })

export const createAdjustmentSchema = z
  .object({
    submissionId: z.string().trim().min(1).max(128),
    adjustedOn: adjustedOnSchema,
    sizeId: z.string().trim().min(1).max(128),
    deltaEggs: z
      .number()
      .int()
      .min(-1_000_000)
      .max(1_000_000)
      .refine(n => n !== 0, 'Adjustment cannot be zero.'),
    reason: z.enum(['damaged', 'spoiled', 'personal_use', 'other', 'recount']),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    d => d.reason !== 'other' || Boolean(d.notes && d.notes.trim().length > 0),
    { path: ['notes'], message: 'Add a short note explaining this loss.' },
  )
  .refine(
    d => d.reason === 'recount' || d.deltaEggs < 0,
    { path: ['deltaEggs'], message: 'Loss adjustments must be negative.' },
  )

export const listAdjustmentsQuerySchema = z.object({
  includeVoided: z
    .preprocess(
      v => (v === undefined || v === '' ? undefined : v === true || v === 'true'),
      z.boolean().optional().default(false),
    ),
})

export const adjustmentIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(128),
})

export type CreateAdjustmentBody = z.infer<typeof createAdjustmentSchema>
export type ListAdjustmentsQuery = z.infer<typeof listAdjustmentsQuerySchema>
export type AdjustmentIdParams = z.infer<typeof adjustmentIdParamsSchema>
