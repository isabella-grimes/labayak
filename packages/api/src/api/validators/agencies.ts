import { z } from "@medusajs/framework/zod"

export const AdminReviewAgency = z.object({
  status: z.enum(["approved", "rejected", "pending"]),
  note: z.string().trim().max(500).nullish(),
})
export type AdminReviewAgencyType = z.infer<typeof AdminReviewAgency>
