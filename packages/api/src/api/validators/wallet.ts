import { z } from "@medusajs/framework/zod"

export const StoreCreateTopup = z.object({
  amount: z.coerce.number().positive().max(10_000_000),
  bank_name: z.string().trim().min(2).max(120),
  transfer_reference: z.string().trim().min(3).max(120),
  transfer_date: z.string().optional(),
  receipt_url: z.string().url().optional(),
  note: z.string().trim().max(500).optional(),
})
export type StoreCreateTopupType = z.infer<typeof StoreCreateTopup>
