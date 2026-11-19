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
  email: z
    .object({
      enabled: z.boolean(),
      from_name: z.string().trim().max(80).nullable(),
      admin_email: z.string().trim().email().nullable().or(z.literal("").transform(() => null)),
    })
    .partial()
    .optional(),
})
export type AdminUpdateIntegrationsType = z.infer<typeof AdminUpdateIntegrations>

export const AdminTestEmail = z.object({ to: z.string().trim().email() })
export type AdminTestEmailType = z.infer<typeof AdminTestEmail>
