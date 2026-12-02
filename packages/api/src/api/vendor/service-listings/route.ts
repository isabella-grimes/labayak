import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"
import { assertPricingUnit, cleanListingDetails } from "../../../lib/provider-catalog/details"
import { teamAccess } from "../../../lib/departments"
import { assertProviderMayList } from "../../../lib/provider-catalog/access"
import type { VendorCreateListingType } from "../../validators/provider-catalog"

/** GET /vendor/service-listings — this provider's listings. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const sellerId = (req as any).seller_context!.seller_id as string
  const listings = await svc.listServiceListings(
    { seller_id: sellerId },
    { order: { created_at: "DESC" }, take: 200 }
  )
  const access = await teamAccess(req.scope, [sellerId])
  res.json({
    listings: listings.map((l) => ({
      ...l,
      fee: l.fee == null ? null : Number(l.fee),
      // Why an approved service may still be off the marketplace.
      // frozen (listing or team) | department (the type is now another department's) | account
      blocked_by: l.frozen ? "frozen" : access.block(sellerId, l.service_type_id),
    })),
  })
}

/**
 * POST /vendor/service-listings — add a service with its fee. Requires an
 * approved provider account and an approved service type; goes to admin review.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<VendorCreateListingType>,
  res: MedusaResponse
) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const sellerId = (req as any).seller_context!.seller_id as string
  const body = req.validatedBody

  await assertProviderMayList(req, sellerId, body.service_type_id)
  const type = await svc.retrieveServiceType(body.service_type_id)
  assertPricingUnit(type.pricing_units, body.pricing_unit)

  const listing = await svc.createServiceListings({
    service_type_id: type.id,
    seller_id: sellerId,
    managed: false,
    title: body.title,
    title_ar: body.title_ar ?? null,
    description: body.description ?? null,
    description_ar: body.description_ar ?? null,
    details: cleanListingDetails(type.fields as any, body.details ?? {}),
    fee: body.fee,
    currency_code: "sar",
    pricing_unit: body.pricing_unit,
    status: "pending",
    is_active: true,
  } as any)

  res.status(201).json({ listing: { ...listing, fee: Number(listing.fee) } })
}
