import { z } from "@medusajs/framework/zod"

const value = z.union([z.string().max(2000), z.number(), z.boolean(), z.array(z.string().max(100)).max(20), z.null()])

export const AdminSavePlugin = z.object({
  enabled: z.boolean().optional(),
  config: z.record(z.string().max(60), value).optional(),
  secrets: z.record(z.string().max(60), z.string().max(4000).nullable()).optional(),
})
export type AdminSavePluginType = z.infer<typeof AdminSavePlugin>

export const AdminTestPlugin = z.object({ phone: z.string().trim().max(30).optional() })
export type AdminTestPluginType = z.infer<typeof AdminTestPlugin>

export const AdminSyncAccounting = z.object({ kind: z.enum(["booking", "purchase"]), id: z.string().trim().min(3).max(80) })
export type AdminSyncAccountingType = z.infer<typeof AdminSyncAccounting>
