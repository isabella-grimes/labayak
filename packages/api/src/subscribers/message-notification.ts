import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { MESSAGING_REDIS_MODULE } from "../modules/messaging-redis"
import type MessagingRedisModuleService from "../modules/messaging-redis/service"
import { notifyProvider, urls } from "../lib/notify"
import { sendEmail } from "../lib/notify/email"

type MessageCreatedData = {
  id: string
  conversation_id: string
  sender_id: string
  sender_type: "customer" | "seller"
  recipient_id: string
}

const THROTTLE_TTL_SECONDS = 900 // 15 minutes

export default async function messageNotificationHandler({
  event,
  container,
}: SubscriberArgs<MessageCreatedData>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { conversation_id, sender_id, sender_type, recipient_id } = event.data

  try {
    // Check throttle — one notification per conversation per recipient per 15 min
    const redisService = container.resolve<MessagingRedisModuleService>(MESSAGING_REDIS_MODULE)
    const throttleKey = `notify:${conversation_id}:${recipient_id}`

    const allowed = await redisService.trySetThrottle(throttleKey, THROTTLE_TTL_SECONDS)

    if (!allowed) {
      // Already notified recently, skip
      return
    }

    // Resolve sender name for the email
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    let senderName = "Someone"

    if (sender_type === "customer") {
      try {
        const { data: customers } = await query.graph({
          entity: "customer",
          fields: ["id", "first_name"],
          filters: { id: sender_id },
        })
        if (customers?.length > 0) {
          senderName = customers[0].first_name || "A customer"
        }
      } catch {
        // Use default name
      }
    } else {
      try {
        const { data: sellers } = await query.graph({
          entity: "seller",
          fields: ["id", "name"],
          filters: { id: sender_id },
        })
        if (sellers?.length > 0) {
          senderName = sellers[0].name || "A vendor"
        }
      } catch {
        // Use default name
      }
    }

    // Labayak: deliver through its own notifications (provider panel + email)
    // and emails, in English and Arabic. Privacy: no message text is included.
    if (sender_type === "customer") {
      await notifyProvider(container, recipient_id, {
        kind: "message",
        title: `New message from ${senderName}`,
        title_ar: `رسالة جديدة من ${senderName}`,
        body: "You have a new message. Open Messages in your panel to read and reply.",
        body_ar: "لديك رسالة جديدة. افتح الرسائل في لوحتك للقراءة والرد.",
        link: `/messages/${conversation_id}`,
      })
      return
    }
    const { data: customers } = await query.graph({
      entity: "customer",
      fields: ["id", "email", "metadata"],
      filters: { id: recipient_id },
    })
    const buyer = customers?.[0] as { email?: string; metadata?: Record<string, unknown> | null } | undefined
    if (!buyer?.email) return
    const site = buyer.metadata?.account_type === "agency" ? urls().agents : urls().store
    const url = `${site}/messages?c=${conversation_id}`
    await sendEmail(container, {
      to: buyer.email,
      subject: `New message from ${senderName}`,
      subject_ar: `رسالة جديدة من ${senderName}`,
      en: { heading: "You have a new message", lines: [`${senderName} replied to you on Labayak.`], button: { url, label: "Read and reply" } },
      ar: { heading: "لديك رسالة جديدة", lines: [`رد عليك ${senderName} في لبيك.`], button: { url, label: "اقرأ ورد" } },
    })
  } catch (err) {
    logger.error(
      `Messaging: notification handler error: ${(err as Error).message}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "messaging.message.created",
}
