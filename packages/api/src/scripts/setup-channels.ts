import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createCustomerGroupsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateSalesChannelsWorkflow,
} from "@medusajs/medusa/core-flows"
import { AGENCY_GROUP_NAME } from "../lib/channels"

/**
 * Sets up Labayak's two storefronts on one backend (idempotent):
 *   - "Labayak Store (B2C)": the existing default channel and its key
 *   - "Labayak Agents (B2B)": a new channel with its own publishable key
 * Both share the same stock locations. Also creates the "Agencies" customer
 * group, used for agency-only pricing.
 *
 *   bunx medusa exec ./src/scripts/setup-channels.ts
 */
export default async function setupChannels({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const scService = container.resolve(Modules.SALES_CHANNEL)
  const customerService = container.resolve(Modules.CUSTOMER)

  const channels = await scService.listSalesChannels({})
  let b2c = channels.find((c) => (c.metadata as any)?.labayak_mode === "b2c")
    ?? channels.find((c) => c.name === "Default Sales Channel")
    ?? channels[0]
  if (!b2c) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: "Labayak Store (B2C)" }] },
    })
    b2c = result[0]
  }
  await updateSalesChannelsWorkflow(container).run({
    input: {
      selector: { id: b2c.id },
      update: {
        name: "Labayak Store (B2C)",
        description: "Public site: pilgrims and families pay by card, Tabby, Tamara, bank transfer or wallet.",
        metadata: { ...(b2c.metadata ?? {}), labayak_mode: "b2c" },
      },
    },
  })

  let b2b = channels.find((c) => (c.metadata as any)?.labayak_mode === "b2b")
  if (!b2b) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: {
        salesChannelsData: [
          {
            name: "Labayak Agents (B2B)",
            description: "Agents site: Umrah agencies pay from their prepaid wallet.",
          },
        ],
      },
    })
    b2b = result[0]
  }
  await updateSalesChannelsWorkflow(container).run({
    input: { selector: { id: b2b.id }, update: { metadata: { ...(b2b.metadata ?? {}), labayak_mode: "b2b" } } },
  })

  // Same stock for both sites.
  const { data: locations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "sales_channels.id"],
  })
  for (const loc of locations as any[]) {
    const has = new Set((loc.sales_channels ?? []).map((s: any) => s.id))
    const add = [b2c.id, b2b.id].filter((id) => !has.has(id))
    if (add.length) {
      await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: loc.id, add } })
    }
  }

  // One publishable key per site.
  const { data: keys } = await query.graph({
    entity: "api_key",
    fields: ["id", "title", "token", "type", "revoked_at", "sales_channels.id"],
    filters: { type: "publishable" },
  })
  const live = (keys as any[]).filter((k) => !k.revoked_at)
  const keyFor = async (channelId: string, title: string) => {
    let key = live.find((k) => (k.sales_channels ?? []).some((s: any) => s.id === channelId))
    if (!key) {
      const { result } = await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title, type: "publishable", created_by: "" }] },
      })
      key = result[0]
      await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: key.id, add: [channelId] } })
    }
    return key.token as string
  }
  const b2cKey = await keyFor(b2c.id, "Labayak Store (B2C)")
  const b2bKey = await keyFor(b2b.id, "Labayak Agents (B2B)")

  const groups = await customerService.listCustomerGroups({ name: AGENCY_GROUP_NAME })
  if (!groups.length) {
    await createCustomerGroupsWorkflow(container).run({
      input: { customersData: [{ name: AGENCY_GROUP_NAME, metadata: { labayak: "agencies" } }] },
    })
  }

  logger.info(`B2C channel ${b2c.id} — publishable key ${b2cKey}`)
  logger.info(`B2B channel ${b2b.id} — publishable key ${b2bKey}`)
  logger.info("Put each key in its storefront's NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY.")
}
