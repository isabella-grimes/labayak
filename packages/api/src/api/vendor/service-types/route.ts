import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { PRICING_UNITS, PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"
import type { VendorCreateServiceTypeType } from "../../validators/packages"

/**
 * POST /vendor/service-types — an approved provider adds a new kind of
 * service to the catalogue. It appears on the sites straight away and is
 * approved for the provider who created it; the admin can edit or hide it
 * under Service Types.
 */
export async function POST(req: AuthenticatedMedusaRequest<VendorCreateServiceTypeType>, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "seller", fields: ["status"], filters: { id: sellerId } })
  if ((data[0] as any)?.status !== "open") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Your provider account must be approved before you can add service types")
  }
  const body = req.validatedBody
  const units = body.pricing_units.filter((u) => (PRICING_UNITS as readonly string[]).includes(u))
  if (!units.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose how the service is charged")
  const handle = body.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40)
  if (!handle) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Use English letters in the name")
  const existing = await svc.listServiceTypes({})
  if (existing.some((t) => t.handle === handle || t.name.toLowerCase() === body.name.toLowerCase())) {
    throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "A service type with this name already exists. Apply for it instead.")
  }
  if (existing.filter((t) => t.created_by_seller_id === sellerId).length >= 20) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You have reached the limit of service types you can create")
  }
  const type = await svc.createServiceTypes({
    handle,
    name: body.name,
    name_ar: body.name_ar ?? null,
    description: body.description ?? null,
    description_ar: body.description_ar ?? null,
    fields: [] as any,
    pricing_units: units as any,
    is_active: true,
    rank: 200,
    created_by_seller_id: sellerId,
  } as any)
  await svc.createProviderServiceTypes({ seller_id: sellerId, service_type_id: type.id, status: "approved", reviewed_at: new Date() } as any)
  res.status(201).json({ service_type: type })
}
