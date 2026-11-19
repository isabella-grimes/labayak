import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { allowedPaymentProviders, DEFAULT_SETTINGS } from "../settings"

/**
 * Labayak runs two storefronts on one backend:
 *   - b2b: the agents site (agencies pay from their prepaid wallet only)
 *   - b2c: the public site (card, Tabby, Tamara, bank transfer, wallet)
 * Each has its own sales channel, tagged with metadata.labayak_mode, and its
 * own publishable key, so the backend always knows which site a request or
 * cart came from.
 */
export type ChannelMode = "b2b" | "b2c"

export const AGENCY_GROUP_NAME = "Agencies"

/**
 * Payment providers each site may use, as set in Admin → Integrations
 * (defaults: agents site wallet only; customer site everything).
 * Checked again at cart completion.
 */
export const PAYMENT_PROVIDERS_BY_MODE: Record<ChannelMode, string[]> = DEFAULT_SETTINGS.payments
export { allowedPaymentProviders }

const cache = new Map<string, { mode: ChannelMode; at: number }>()

export async function getChannelMode(
  container: { resolve: (k: string) => any },
  salesChannelId: string | null | undefined
): Promise<ChannelMode> {
  if (!salesChannelId) {
    return "b2c"
  }
  const hit = cache.get(salesChannelId)
  if (hit && Date.now() - hit.at < 60_000) {
    return hit.mode
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "metadata"],
    filters: { id: salesChannelId },
  })
  const mode: ChannelMode = (data[0] as any)?.metadata?.labayak_mode === "b2b" ? "b2b" : "b2c"
  cache.set(salesChannelId, { mode, at: Date.now() })
  return mode
}

/** The site a store request came from, from its publishable key. */
export async function getRequestMode(req: {
  scope: { resolve: (k: string) => any }
  publishable_key_context?: { sales_channel_ids?: string[] }
}): Promise<ChannelMode> {
  const id = req.publishable_key_context?.sales_channel_ids?.[0]
  return getChannelMode(req.scope, id)
}

export type AgencyStatus = "pending" | "approved" | "rejected"

export function accountTypeOf(customer: { metadata?: Record<string, unknown> | null } | null | undefined) {
  const m = customer?.metadata ?? {}
  return {
    type: (m.account_type === "agency" ? "agency" : "individual") as "agency" | "individual",
    agencyStatus: (m.agency_status as AgencyStatus | undefined) ?? null,
  }
}

/** B2B buying needs an agency account Labayak has approved. */
export function assertApprovedAgency(customer: { metadata?: Record<string, unknown> | null } | null | undefined) {
  const { type, agencyStatus } = accountTypeOf(customer)
  if (type !== "agency") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "The agents site is for registered Umrah agencies. Please use the Labayak customer site."
    )
  }
  if (agencyStatus !== "approved") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Your agency account is waiting for Labayak approval. You can book once it is approved."
    )
  }
}
