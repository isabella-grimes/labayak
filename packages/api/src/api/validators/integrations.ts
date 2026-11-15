import { z } from "@medusajs/framework/zod"

const pct = z.coerce.number().min(0).max(100).nullable()

export const AdminUpdateIntegrations = z.object({
  hotels: z
    .object({
      enabled: z.boolean(),
      // A new key to save. Omit to keep the current one; null goes back to the server's .env key.
      api_key: z.string().trim().min(8).max(200).nullable().optional(),
      markup_b2b: pct,
      markup_b2c: pct,
    })
    .partial()
    .optional(),
  flights: z.object({ enabled: z.boolean() }).optional(),
  payments: z
    .object({
      b2b: z.array(z.string()).min(1),
      b2c: z.array(z.string()).min(1),
    })
    .partial()
    .optional(),
})
export type AdminUpdateIntegrationsType = z.infer<typeof AdminUpdateIntegrations>
