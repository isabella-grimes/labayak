import { z } from "@medusajs/framework/zod"

export const StoreCreateQuoteRequest = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(30).optional(),
  company_name: z.string().trim().max(160).optional(),
  trip_type: z.enum(["umrah", "hajj"]).default("umrah"),
  services: z.array(z.string().trim().min(1).max(60)).min(1).max(20),
  listing_id: z.string().startsWith("svl_").optional(),
  travellers: z.coerce.number().int().min(1).max(5000).default(1),
  arrival_date: z.coerce.date().optional(),
  departure_date: z.coerce.date().optional(),
  nationality: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(2000).optional(),
})
export type StoreCreateQuoteRequestType = z.infer<typeof StoreCreateQuoteRequest>

export const AdminUpdateQuoteRequest = z.object({
  status: z.enum(["new", "in_progress", "quoted", "closed"]).optional(),
  quoted_amount: z.coerce.number().positive().nullish(),
  reply: z.string().trim().max(2000).nullish(),
})
export type AdminUpdateQuoteRequestType = z.infer<typeof AdminUpdateQuoteRequest>
