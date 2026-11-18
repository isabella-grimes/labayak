import { z } from "@medusajs/framework/zod"

/** A department creates an agent (agency login) that it then owns. */
export const VendorCreateAgent = z.object({
  company_name: z.string().trim().min(2).max(200),
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().max(100).nullish(),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(40).nullish(),
  password: z.string().min(8).max(200),
})
export type VendorCreateAgentType = z.infer<typeof VendorCreateAgent>

export const VendorUpdateAgent = z.discriminatedUnion("action", [
  z.object({ action: z.literal("suspend"), note: z.string().trim().max(500).nullish() }),
  z.object({ action: z.literal("reactivate") }),
  z.object({ action: z.literal("password"), password: z.string().min(8).max(200) }),
])
export type VendorUpdateAgentType = z.infer<typeof VendorUpdateAgent>

export const VendorReviewTopup = z.object({
  action: z.enum(["approve", "reject"]),
  note: z.string().trim().max(500).optional(),
})
export type VendorReviewTopupType = z.infer<typeof VendorReviewTopup>
