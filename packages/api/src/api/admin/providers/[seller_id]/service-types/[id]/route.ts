import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../../../modules/provider-catalog"
import type { AdminReviewProviderTypeType } from "../../../../../validators/provider-catalog"

/** POST /admin/providers/:seller_id/service-types/:id — approve or reject a provider's service type. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminReviewProviderTypeType>,
  res: MedusaResponse
) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const [link] = await svc.listProviderServiceTypes({ id: req.params.id, seller_id: req.params.seller_id })
  if (!link) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Service type application not found")
  }
  const updated = await svc.updateProviderServiceTypes({
    id: link.id,
    status: req.validatedBody.status,
    admin_note: req.validatedBody.admin_note ?? null,
    reviewed_by: req.auth_context.actor_id,
    reviewed_at: new Date(),
  })
  res.json({ provider_service_type: updated })
}
