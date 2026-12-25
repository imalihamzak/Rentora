import { z } from 'zod'
export const isoTime = z.string().datetime({ offset: true })
export const windowSchema = z.object({ start: isoTime, end: isoTime })
export const basket = windowSchema.extend({
  vendorId: z.string().optional(),
  items: z
    .array(
      z.object({
        listingId: z.string().min(1),
        qty: z.number().int().min(1).max(25),
        addons: z.array(z.string()).max(20).default([]),
      }),
    )
    .min(1)
    .max(25),
  mode: z.enum(['delivery', 'pickup']),
  address: z.string().max(300).default(''),
  notes: z.string().max(1500).default(''),
})
export const email = z.string().trim().email().toLowerCase()
export const password = z.string().min(8).max(72)
export const name = z.string().trim().min(2).max(100)
export const scenarios = z
  .enum(['success', 'decline', 'timeout', 'duplicate', 'late', 'authorization', 'failure'])
  .default('success')
