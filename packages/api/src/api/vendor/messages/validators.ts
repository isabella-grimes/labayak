import { z } from "zod"

export type VendorListConversationsType = z.infer<typeof VendorListConversations>
export const VendorListConversations = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
})

export type VendorGetMessagesType = z.infer<typeof VendorGetMessages>
export const VendorGetMessages = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
})

export type VendorSendReplyType = z.infer<typeof VendorSendReply>
export const VendorSendReply = z.object({
  body: z.string().max(2000).optional().default(""),
  /** Keys returned by POST /vendor/messages/:id/attachments (up to 5). */
  attachments: z.array(z.string().min(1).max(400)).max(5).optional().default([]),
}).refine((data) => data.body.trim().length > 0 || data.attachments.length > 0, { message: "Write a message or attach a file" })

export type VendorMarkReadType = z.infer<typeof VendorMarkRead>
export const VendorMarkRead = z.object({})
