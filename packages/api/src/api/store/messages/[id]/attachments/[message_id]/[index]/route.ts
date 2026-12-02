import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { MESSAGING_MODULE } from "../../../../../../../modules/messaging"
import type MessagingModuleService from "../../../../../../../modules/messaging/service"
import { findAttachment, sendChatFile } from "../../../../../../../lib/chat-files"

/** GET /store/messages/:id/attachments/:message_id/:index — for the customer in this conversation only. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MessagingModuleService>(MESSAGING_MODULE)
  const [conversation] = await service.listConversations({ id: req.params.id, buyer_id: req.auth_context.actor_id }, { take: 1 })
  if (!conversation) throw new MedusaError(MedusaError.Types.NOT_FOUND, "File not found")
  const a = await findAttachment(service, conversation.id, req.params.message_id, req.params.index)
  await sendChatFile(req.scope, res, a)
}
