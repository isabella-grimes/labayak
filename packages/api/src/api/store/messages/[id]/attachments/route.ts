import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { MESSAGING_MODULE } from "../../../../../modules/messaging"
import type MessagingModuleService from "../../../../../modules/messaging/service"
import { storeChatFile } from "../../../../../lib/chat-files"
import type { ChatUploadType } from "../../validators"

/**
 * POST /store/messages/:id/attachments { filename, content (base64) }
 * Stores a photo or file for this conversation (privately) and returns the
 * key to send with the message.
 */
export async function POST(req: AuthenticatedMedusaRequest<ChatUploadType>, res: MedusaResponse) {
  const service = req.scope.resolve<MessagingModuleService>(MESSAGING_MODULE)
  const customerId = req.auth_context.actor_id
  const [conversation] = await service.listConversations({ id: req.params.id, buyer_id: customerId }, { take: 1 })
  if (!conversation) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Conversation not found")
  if ((await service.checkBuyersBlocked([customerId])).has(customerId)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Your chat access has been suspended")
  }
  const file = await storeChatFile(req.scope, conversation.id, customerId, req.validatedBody)
  res.status(201).json({ file })
}
