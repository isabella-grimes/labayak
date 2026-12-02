import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { notify } from "../../../../../lib/notify"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../../modules/provider-catalog"
import type { AdminFreezeTeamType } from "../../../../validators/departments"
import { sellerService } from "../../route"

/**
 * POST /admin/teams/:id/freeze { frozen, reason } — freeze (or unfreeze) a
 * team: all its services leave the marketplace until unfrozen.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminFreezeTeamType>, res: MedusaResponse) {
  const svc = sellerService(req)
  const [seller] = await svc.listSellers({ id: req.params.id })
  if (!seller) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Team not found")
  const { frozen, reason } = req.validatedBody
  const was = Boolean(seller.metadata?.frozen)
  await svc.updateSellers([
    { id: seller.id, metadata: { ...(seller.metadata ?? {}), frozen, frozen_reason: frozen ? reason ?? null : null } },
  ])
  if (!frozen) {
    // Also lift any freeze on a single service type from before.
    const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
    const links = await catalog.listProviderServiceTypes({ seller_id: seller.id, frozen: true })
    if (links.length) await catalog.updateProviderServiceTypes(links.map((l) => ({ id: l.id, frozen: false, frozen_reason: null })) as any)
  }
  if (was !== frozen) notify.providerFrozen(req.scope, seller.id, frozen, reason)
  res.json({ id: seller.id, frozen })
}
