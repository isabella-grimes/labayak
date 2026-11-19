import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework"

import { MESSAGING_MODULE } from "../../../../modules/messaging"
import type MessagingModuleService from "../../../../modules/messaging/service"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const service = req.scope.resolve<MessagingModuleService>(MESSAGING_MODULE)
  const sellerId = (req as any).seller_context?.seller_id as string // Mercur 2.4: the signed-in member acts for this provider

  const unread_count = await service.getUnreadCountTotal({
    seller_id: sellerId,
  })

  res.json({ unread_count })
}
