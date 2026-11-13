import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { capturePaymentWorkflow } from "@medusajs/medusa/core-flows"
import { WALLET_PROVIDER_ID } from "../modules/wallet-payment/constants"

/**
 * Safety net for the wallet-capture subscriber: every 5 minutes, capture any
 * wallet payment that was authorized (money already debited) but not captured.
 */
export default async function captureWalletPayments(container: MedusaContainer) {
  const paymentService = container.resolve(Modules.PAYMENT)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const payments = await paymentService.listPayments(
    { provider_id: WALLET_PROVIDER_ID, captured_at: null, canceled_at: null } as any,
    { take: 200 }
  )

  for (const payment of payments) {
    const ageMs = Date.now() - new Date(payment.created_at as any).getTime()
    if (ageMs < 60_000) {
      continue
    }
    try {
      await capturePaymentWorkflow(container).run({
        input: { payment_id: payment.id, captured_by: "system" },
      })
      logger.info(`[wallet] Captured wallet payment ${payment.id}`)
    } catch (e) {
      logger.error(`[wallet] Capture failed for ${payment.id}: ${(e as Error).message}`)
    }
  }
}

export const config = {
  name: "capture-wallet-payments",
  schedule: "*/5 * * * *",
}
