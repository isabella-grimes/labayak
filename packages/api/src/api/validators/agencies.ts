import { z } from "@medusajs/framework/zod"

export const AdminReviewAgency = z.object({
  status: z.enum(["approved", "rejected", "pending"]),
  note: z.string().trim().max(500).nullish(),
})
export type AdminReviewAgencyType = z.infer<typeof AdminReviewAgency>

export const AdminCreateAgency = z.object({
  company_name: z.string().trim().min(2).max(200),
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().max(100).nullish(),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(40).nullish(),
  password: z.string().min(8).max(200),
})
export type AdminCreateAgencyType = z.infer<typeof AdminCreateAgency>

export const AdminSetAgencyPassword = z.object({
  password: z.string().min(8).max(200),
})
export type AdminSetAgencyPasswordType = z.infer<typeof AdminSetAgencyPassword>
