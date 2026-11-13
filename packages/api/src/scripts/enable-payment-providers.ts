import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Turns on every configured Labayak payment method (wallet, and Tabby/Tamara
 * when their keys are set) for every region.
 *
 *   bunx medusa exec ./src/scripts/enable-payment-providers.ts
 *
 * Run it again after adding Tabby or Tamara keys.
 */
export default async function enablePaymentProviders({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const paymentService = container.resolve(Modules.PAYMENT)
  const regionService = container.resolve(Modules.REGION)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const providers = await paymentService.listPaymentProviders({ is_enabled: true })
  const wanted = providers
    .map((p) => p.id)
    .filter((id) => ["pp_wallet_wallet", "pp_tabby_tabby", "pp_tamara_tamara"].includes(id))

  const regions = await regionService.listRegions({})
  for (const region of regions) {
    const { data } = await query.graph({
      entity: "region",
      fields: ["id", "payment_providers.id"],
      filters: { id: region.id },
    })
    const current = ((data[0] as any)?.payment_providers ?? []).map((p: any) => p.id)
    const next = [...new Set([...current, ...wanted])]

    await updateRegionsWorkflow(container).run({
      input: { selector: { id: region.id }, update: { payment_providers: next } },
    })
    logger.info(`Region ${region.name}: payment methods ${next.join(", ")}`)
  }
}
