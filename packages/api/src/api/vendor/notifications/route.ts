import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PROVIDER_NOTIFICATION_MODULE, ProviderNotificationModuleService } from "../../../modules/provider-notification"

/** GET /vendor/notifications — this provider's latest notifications and how many are unread. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const svc: ProviderNotificationModuleService = req.scope.resolve(PROVIDER_NOTIFICATION_MODULE)
  const [notifications] = await svc.listAndCountProviderNotifications({ seller_id: sellerId }, { order: { created_at: "DESC" }, take: 100 })
  const [, unread] = await svc.listAndCountProviderNotifications({ seller_id: sellerId, read_at: null }, { take: 1 })
  res.json({ notifications: notifications.map(({ dedupe_key, ...n }) => n), unread })
}
