import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"
import { assertPricingUnit, cleanListingDetails } from "../../../../lib/provider-catalog/details"
import type { VendorUpdateListingType } from "../../../validators/provider-catalog"
import { assertProviderMayList } from "../../../../lib/provider-catalog/access"

async function ownListing(req: AuthenticatedMedusaRequest<any>) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const sellerId = (req as any).seller_context!.seller_id as string
  const [listing] = await svc.listServiceListings({ id: req.params.id, seller_id: sellerId })
  if (!listing) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Service not found")
  }
  return { svc, sellerId, listing }
}

/**
 * POST /vendor/service-listings/:id — edit a service. Changing what agencies
 * see (title, details, fee, unit) sends it back for admin review; pausing or
 * resuming (`is_active`) does not.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<VendorUpdateListingType>,
  res: MedusaResponse
) {
  const { svc, sellerId, listing } = await ownListing(req)
  const body = req.validatedBody
  const { is_active, ...content } = body
  const changesContent = Object.keys(content).length > 0

  const update: Record<string, unknown> = { id: listing.id }
  if (is_active !== undefined) {
    update.is_active = is_active
  }
  if (changesContent) {
    await assertProviderMayList(req, sellerId, listing.service_type_id)
    const type = await svc.retrieveServiceType(listing.service_type_id)
    if (content.pricing_unit) {
      assertPricingUnit(type.pricing_units, content.pricing_unit)
    }
    Object.assign(update, content)
    if (content.details !== undefined) {
      update.details = cleanListingDetails(type.fields as any, content.details ?? {})
    }
    update.status = "pending"
    update.admin_note = null
    update.reviewed_at = null
    update.reviewed_by = null
  }

  const updated = await svc.updateServiceListings(update as any)
  res.json({ listing: { ...updated, fee: updated.fee == null ? null : Number(updated.fee) } })
}

/** DELETE /vendor/service-listings/:id */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { svc, listing } = await ownListing(req)
  await svc.softDeleteServiceListings(listing.id)
  res.json({ id: listing.id, deleted: true })
}
