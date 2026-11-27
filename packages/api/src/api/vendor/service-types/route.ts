import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { listTeams } from "../../../lib/departments"
import { PRICING_UNITS, PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"
import type { VendorCreateServiceTypeType } from "../../validators/packages"

/**
 * POST /vendor/service-types — a team adds a new kind of service to its own
 * department. Every team in that department can sell it straight away; the
 * admin can edit, move or hide it under Service types.
 */
export async function POST(req: AuthenticatedMedusaRequest<VendorCreateServiceTypeType>, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const [team] = await listTeams(req.scope, { id: sellerId })
  if (team?.status !== "open") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Your team account must be active before you can add service types")
  }
  if (!team.department) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Labayak hasn't placed your team in a department yet")
  }
  const body = req.validatedBody
  const units = body.pricing_units.filter((u) => (PRICING_UNITS as readonly string[]).includes(u))
  if (!units.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose how the service is charged")
  const handle = body.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40)
  if (!handle) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Use English letters in the name")
  const existing = await svc.listServiceTypes({})
  if (existing.some((t) => t.handle === handle || t.name.toLowerCase() === body.name.toLowerCase())) {
    throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "A service type with this name already exists")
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
    department: team.department,
  } as any)
  res.status(201).json({ service_type: type })
}
