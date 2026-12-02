import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MESSAGING_MODULE } from "../../../../../../../modules/messaging"
import type MessagingModuleService from "../../../../../../../modules/messaging/service"
import { findAttachment, sendChatFile } from "../../../../../../../lib/chat-files"

/** GET /admin/messages/:id/attachments/:message_id/:index — the admin can open any chat file (moderation). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<MessagingModuleService>(MESSAGING_MODULE)
  const a = await findAttachment(service, req.params.id, req.params.message_id, req.params.index)
  await sendChatFile(req.scope, res, a)
}
