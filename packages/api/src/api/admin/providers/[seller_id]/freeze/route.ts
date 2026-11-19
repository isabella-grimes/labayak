import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { notify } from "../../../../../lib/notify"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../../modules/provider-catalog"
import type { AdminFreezeProviderType } from "../../../../validators/provider-catalog"

/**
 * POST /admin/providers/:seller_id/freeze { frozen, reason }
 * Freeze (or unfreeze) every service type of a provider at once: all their
 * services leave the marketplace until unfrozen.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminFreezeProviderType>, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const { frozen, reason } = req.validatedBody
  const links = await svc.listProviderServiceTypes({ seller_id: req.params.seller_id })
  if (links.length) {
    await svc.updateProviderServiceTypes(
      links.map((l) => ({
        id: l.id,
        frozen,
        frozen_reason: frozen ? reason ?? null : null,
        reviewed_by: req.auth_context.actor_id,
        reviewed_at: new Date(),
      })) as any
    )
  }
  if (links.some((l) => l.frozen !== frozen)) notify.providerFrozen(req.scope, req.params.seller_id, frozen, reason)
  res.json({ seller_id: req.params.seller_id, frozen, service_types: links.length })
}
