import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { capturePaymentWorkflow } from "@medusajs/medusa/core-flows"
import { WALLET_PROVIDER_ID } from "../modules/wallet-payment/constants"

/**
 * Wallet money leaves the agency's balance at checkout, so capture the payment
 * as soon as the order group exists. Mercur then splits the captured payment
 * into one payment per vendor order, which is what vendors refund from.
 */
export default async function walletCaptureHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: groups } = await query.graph({
    entity: "order_group",
    fields: ["id", "cart_id"],
    filters: { id: data.id },
  })
  const cartId = (groups[0] as any)?.cart_id
  if (!cartId) {
    return
  }

  // The event can arrive a moment before the payment row is committed, so
  // look a few times. The capture-wallet-payments job sweeps anything missed.
  let payments: any[] = []
  for (let attempt = 0; attempt < 5 && !payments.length; attempt++) {
    if (attempt) {
      await new Promise((r) => setTimeout(r, 1000))
    }
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: [
        "id",
        "payment_collection.payments.id",
        "payment_collection.payments.provider_id",
        "payment_collection.payments.captured_at",
      ],
      filters: { id: cartId },
    })
    payments = (carts[0] as any)?.payment_collection?.payments ?? []
  }
  for (const payment of payments) {
    if (payment.provider_id !== WALLET_PROVIDER_ID || payment.captured_at) {
      continue
    }
    try {
      await capturePaymentWorkflow(container).run({
        input: { payment_id: payment.id, captured_by: "system" },
      })
    } catch (e) {
      logger.error(
        `[wallet] Could not capture wallet payment ${payment.id}: ${(e as Error).message}`
      )
    }
  }
}

export const config: SubscriberConfig = {
  event: "order_group.created",
}
