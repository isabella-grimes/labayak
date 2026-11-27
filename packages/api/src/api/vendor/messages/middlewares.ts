import {
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework"
import { MiddlewareRoute } from "@medusajs/medusa"

import {
  VendorGetMessages,
  VendorListConversations,
  VendorMarkRead,
  VendorSendReply,
} from "./validators"
import { ChatUpload } from "../../store/messages/validators"
import { rateLimit } from "../../../lib/security"
import { vendorMessagingQueryConfig } from "./query-config"

export const vendorMessagingMiddlewares: MiddlewareRoute[] = [
  // Photos and files: up to 10 MB each (sent base64), 40 per 10 minutes.
  {
    method: ["POST"],
    matcher: "/vendor/messages/:id/attachments",
    bodyParser: { sizeLimit: "15mb" },
    middlewares: [rateLimit({ bucket: "chat-upload", max: 40, windowSec: 600 }), validateAndTransformBody(ChatUpload)],
  },
  {
    method: ["GET"],
    matcher: "/vendor/messages",
    middlewares: [
      validateAndTransformQuery(
        VendorListConversations,
        vendorMessagingQueryConfig.listConversations
      ),
    ],
  },
  {
    method: ["GET"],
    matcher: "/vendor/messages/:id",
    middlewares: [
      validateAndTransformQuery(
        VendorGetMessages,
        vendorMessagingQueryConfig.listMessages
      ),
    ],
  },
  {
    method: ["POST"],
    matcher: "/vendor/messages/:id",
    middlewares: [
      validateAndTransformBody(VendorSendReply),
    ],
  },
  {
    method: ["POST"],
    matcher: "/vendor/messages/:id/read",
    middlewares: [
      validateAndTransformBody(VendorMarkRead),
    ],
  },
]
