import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { fullPackage, itemFromListing, type PackageItem } from "../../../../../../lib/packages"
import type { AgentAddItemType } from "../../../../../validators/packages"
import { currentDraft } from "../route"

/**
 * POST /store/agent/packages/draft/items — "Add to package" from flight
 * search, hotel search or the services marketplace. Service items are
 * copied from the listing on the server; flight and hotel items keep the
 * price seen in search as a cost reference only.
 */
export async function POST(req: MedusaRequest<AgentAddItemType>, res: MedusaResponse) {
  const body = req.validatedBody
  const { svc, draft } = await currentDraft(req)
  const items = ((draft!.items as unknown) as PackageItem[]) ?? []
  if (items.length >= 40) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A package can hold up to 40 items")
  }
  let item: PackageItem
  if (body.kind === "service") {
    if (items.some((i) => i.listing_id === body.listing_id)) {
      return res.json({ package: fullPackage(draft), added: false })
    }
    item = await itemFromListing(req, body.listing_id)
  } else {
    item = {
      id: `itm_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      kind: body.kind,
      title: body.title,
      provider_name: body.provider_name ?? null,
      unit_cost: body.unit_cost,
      details: body.details ?? {},
    }
  }
  const updated = await svc.updateUmrahPackages({ id: draft!.id, items: [...items, item] as any })
  res.status(201).json({ package: fullPackage(updated), added: true })
}
