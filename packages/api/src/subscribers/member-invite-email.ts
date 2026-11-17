import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { notify } from "../lib/notify"

/**
 * A provider invited someone to its team (provider panel → Settings → Users).
 * Mercur creates the invitation but sends nothing, so the invited person
 * would never get the link: email it to them.
 */
export default async function memberInviteEmail({ event: { data }, container }: SubscriberArgs<{ id: string; token: string }>) {
  const { data: invites } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "member_invite",
    fields: ["id", "email", "seller.name"],
    filters: { id: data.id },
  })
  const invite = invites[0] as { email?: string; seller?: { name?: string } } | undefined
  if (!invite?.email || !data.token) return
  notify.memberInvited(container, { email: invite.email, token: data.token, seller_name: invite.seller?.name ?? null })
}

export const config: SubscriberConfig = {
  event: "member_invite.created",
}
