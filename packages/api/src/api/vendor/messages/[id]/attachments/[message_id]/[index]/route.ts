import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { MESSAGING_MODULE } from "../../../../../../../modules/messaging"
import type MessagingModuleService from "../../../../../../../modules/messaging/service"
import { findAttachment, sendChatFile } from "../../../../../../../lib/chat-files"

/** GET /vendor/messages/:id/attachments/:message_id/:index — for the team in this conversation only. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MessagingModuleService>(MESSAGING_MODULE)
  const sellerId = (req as any).seller_context?.seller_id as string
  const [conversation] = await service.listConversations({ id: req.params.id, seller_id: sellerId }, { take: 1 })
  if (!conversation) throw new MedusaError(MedusaError.Types.NOT_FOUND, "File not found")
  const a = await findAttachment(service, conversation.id, req.params.message_id, req.params.index)
  await sendChatFile(req.scope, res, a)
}
