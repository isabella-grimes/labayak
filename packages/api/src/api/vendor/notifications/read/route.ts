import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PROVIDER_NOTIFICATION_MODULE, ProviderNotificationModuleService } from "../../../../modules/provider-notification"
import type { VendorReadNotificationsType } from "../../../validators/notifications"

/** POST /vendor/notifications/read { ids } — mark some (or, without ids, all) notifications read. */
export async function POST(req: AuthenticatedMedusaRequest<VendorReadNotificationsType>, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const svc: ProviderNotificationModuleService = req.scope.resolve(PROVIDER_NOTIFICATION_MODULE)
  const ids = req.validatedBody.ids
  const unread = await svc.listProviderNotifications({ seller_id: sellerId, read_at: null, ...(ids?.length ? { id: ids } : {}) }, { take: 1000 })
  if (unread.length) {
    const now = new Date()
    await svc.updateProviderNotifications(unread.map((n) => ({ id: n.id, read_at: now })))
  }
  res.json({ read: unread.length })
}
