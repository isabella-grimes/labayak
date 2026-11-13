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

export const AdminReviewTopup = z.object({
  admin_note: z.string().trim().max(500).optional(),
})
export type AdminReviewTopupType = z.infer<typeof AdminReviewTopup>

export const AdminAdjustWallet = z.object({
  type: z.enum(["credit", "debit"]),
  amount: z.coerce.number().positive().max(10_000_000),
  note: z.string().trim().min(3).max(500),
})
export type AdminAdjustWalletType = z.infer<typeof AdminAdjustWallet>
