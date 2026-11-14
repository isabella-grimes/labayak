import { z } from "@medusajs/framework/zod"

export const StoreSubmitOrderTransfer = z.object({
  bank_name: z.string().trim().min(2).max(120),
  transfer_reference: z.string().trim().min(3).max(120),
  transfer_date: z.coerce.date().optional(),
  note: z.string().trim().max(500).optional(),
})
export type StoreSubmitOrderTransferType = z.infer<typeof StoreSubmitOrderTransfer>

export const AdminReviewOrderTransfer = z.object({
  action: z.enum(["confirm", "reject"]),
  admin_note: z.string().trim().max(500).optional(),
})
export type AdminReviewOrderTransferType = z.infer<typeof AdminReviewOrderTransfer>
