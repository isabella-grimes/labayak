import { z } from "@medusajs/framework/zod"

export const VendorReadNotifications = z.object({
  ids: z.array(z.string().startsWith("pnot_")).max(1000).optional(),
})
export type VendorReadNotificationsType = z.infer<typeof VendorReadNotifications>
