import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { WALLET_MODULE, WalletModuleService } from "../modules/wallet"
import { WALLET_PROVIDER_ID } from "../modules/wallet-payment/constants"
import { applyWalletTransaction } from "../workflows/wallet/utils/apply-transaction"

/**
 * When a vendor or admin refunds an order that was paid from the wallet,
 * return the refunded amount to the agency's balance. Each refund is credited
 * once: the refund id is stored as the transaction reference.
 */
export default async function walletRefundHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const walletService: WalletModuleService = container.resolve(WALLET_MODULE)

  const { data: payments } = await query.graph({
    entity: "payment",
    fields: [
      "id",
      "provider_id",
      "currency_code",
      "refunds.id",
      "refunds.amount",
      "payment_collection.order.customer_id",
      "payment_collection.cart.customer_id",
    ],
    filters: { id: data.id },
  })

  const payment: any = payments[0]
  if (!payment || payment.provider_id !== WALLET_PROVIDER_ID) {
    return
  }

  const customerId =
    payment.payment_collection?.order?.customer_id ??
    payment.payment_collection?.cart?.customer_id

  if (!customerId) {
    logger.error(
      `[wallet] Refund on payment ${payment.id} has no customer — credit it manually`
    )
    return
  }

  for (const refund of payment.refunds ?? []) {
    const alreadyCredited = await walletService.listWalletTransactions({
      reference: refund.id,
      reason: "refund",
    })
    if (alreadyCredited.length) {
      continue
    }
    await applyWalletTransaction(container, {
      customer_id: customerId,
      type: "credit",
      reason: "refund",
      amount: String(refund.amount),
      currency_code: payment.currency_code,
      reference: refund.id,
      note: `Refund of payment ${payment.id}`,
      created_by: "system",
    })
  }
}

export const config: SubscriberConfig = {
  event: "payment.refunded",
}
