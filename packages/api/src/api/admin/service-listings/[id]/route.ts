import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"
import { assertPricingUnit, cleanListingDetails } from "../../../../lib/provider-catalog/details"
import type { AdminUpdateListingType } from "../../../validators/provider-catalog"

/**
 * POST /admin/service-listings/:id — approve/reject a provider's service, or
 * edit a Labayak-managed one (e.g. set a visa company's fee).
 */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminUpdateListingType>,
  res: MedusaResponse
) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const listing = await svc.retrieveServiceListing(req.params.id)
  const body = req.validatedBody

  const contentKeys = ["fee", "provider_name", "title", "title_ar", "description", "description_ar", "details", "pricing_unit"] as const
  const editsContent = contentKeys.some((k) => body[k] !== undefined)
  if (editsContent && !listing.managed) {
    // Providers own their prices and wording; admins approve or reject them.
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Only Labayak-managed services can be edited here. Reject the service with a note to ask the provider for changes."
    )
  }

  const update: Record<string, unknown> = { id: listing.id, ...body }
  if (body.frozen === false) update.frozen_reason = null
  if (body.details !== undefined || body.pricing_unit) {
    const type = await svc.retrieveServiceType(listing.service_type_id)
    if (body.pricing_unit) assertPricingUnit(type.pricing_units, body.pricing_unit)
    if (body.details !== undefined) update.details = cleanListingDetails(type.fields as any, body.details ?? {})
  }
  if (body.status) {
    update.reviewed_by = req.auth_context.actor_id
    update.reviewed_at = new Date()
  }

  const updated = await svc.updateServiceListings(update as any)
  res.json({ listing: { ...updated, fee: updated.fee == null ? null : Number(updated.fee) } })
}
