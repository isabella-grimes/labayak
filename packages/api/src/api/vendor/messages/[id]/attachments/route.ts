import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { MESSAGING_MODULE } from "../../../../../modules/messaging"
import type MessagingModuleService from "../../../../../modules/messaging/service"
import { storeChatFile } from "../../../../../lib/chat-files"
import type { ChatUploadType } from "../../../../store/messages/validators"

/**
 * POST /vendor/messages/:id/attachments { filename, content (base64) }
 * Stores a photo or file for this conversation (privately) and returns the
 * key to send with the reply.
 */
export async function POST(req: AuthenticatedMedusaRequest<ChatUploadType>, res: MedusaResponse) {
  const service = req.scope.resolve<MessagingModuleService>(MESSAGING_MODULE)
  const sellerId = (req as any).seller_context?.seller_id as string
  const [conversation] = await service.listConversations({ id: req.params.id, seller_id: sellerId }, { take: 1 })
  if (!conversation) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Conversation not found")
  const file = await storeChatFile(req.scope, conversation.id, sellerId, req.validatedBody)
  res.status(201).json({ file })
}
