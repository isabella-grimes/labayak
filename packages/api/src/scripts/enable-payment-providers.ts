import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"
import { PAYMENT_PROVIDERS_BY_MODE } from "../lib/channels"

const ALL_LABAYAK_PROVIDERS = [...new Set(Object.values(PAYMENT_PROVIDERS_BY_MODE).flat())]

/**
 * Turns on every configured Labayak payment method (wallet, bank transfer, and
 * Stripe/Tabby/Tamara when their keys are set) for every region. Which site
 * may use which method is enforced per sales channel at checkout.
 *
 *   bunx medusa exec ./src/scripts/enable-payment-providers.ts
 *
 * Run it again after adding Stripe, Tabby or Tamara keys.
 */
export default async function enablePaymentProviders({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const paymentService = container.resolve(Modules.PAYMENT)
  const regionService = container.resolve(Modules.REGION)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const providers = await paymentService.listPaymentProviders({ is_enabled: true })
  const wanted = providers
    .map((p) => p.id)
    .filter((id) => ALL_LABAYAK_PROVIDERS.includes(id))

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
