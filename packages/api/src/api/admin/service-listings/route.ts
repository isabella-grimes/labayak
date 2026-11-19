import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"
import { assertPricingUnit, cleanListingDetails } from "../../../lib/provider-catalog/details"
import type { AdminCreateManagedListingType } from "../../validators/provider-catalog"

/** GET /admin/service-listings?status=pending&service_type_id=&managed=true|false */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const filters: Record<string, unknown> = {}
  if (req.query.status) filters.status = req.query.status
  if (req.query.service_type_id) filters.service_type_id = req.query.service_type_id
  if (req.query.managed === "true") filters.managed = true
  if (req.query.managed === "false") filters.managed = false

  const [listings, count] = await svc.listAndCountServiceListings(filters, {
    order: { created_at: "DESC" },
    take: Math.min(Number(req.query.limit ?? 200), 500),
  })

  const sellerIds = [...new Set(listings.map((l) => l.seller_id).filter(Boolean))] as string[]
  const { data: sellers } = sellerIds.length
    ? await query.graph({ entity: "seller", fields: ["id", "name", "status"], filters: { id: sellerIds } })
    : { data: [] as any[] }
  const sellerById = new Map<string, any>(sellers.map((s: any) => [s.id, s] as [string, any]))
  const types = await svc.listServiceTypes({}, { take: 200 })
  const typeById = new Map(types.map((t) => [t.id, t]))

  res.json({
    listings: listings.map((l) => ({
      ...l,
      fee: l.fee == null ? null : Number(l.fee),
      service_type: typeById.get(l.service_type_id)
        ? { id: l.service_type_id, name: typeById.get(l.service_type_id)!.name, handle: typeById.get(l.service_type_id)!.handle }
        : null,
      provider: l.managed
        ? { name: l.provider_name, managed: true }
        : { name: (sellerById.get(l.seller_id!) as any)?.name ?? l.seller_id, status: (sellerById.get(l.seller_id!) as any)?.status, managed: false },
    })),
    count,
  })
}

/** POST /admin/service-listings — add a Labayak-managed service (fulfilled by Labayak's team). */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminCreateManagedListingType>,
  res: MedusaResponse
) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const body = req.validatedBody
  const type = await svc.retrieveServiceType(body.service_type_id)
  assertPricingUnit(type.pricing_units, body.pricing_unit)
  const listing = await svc.createServiceListings({
    ...body,
    managed: true,
    seller_id: null,
    details: cleanListingDetails(type.fields as any, body.details ?? {}),
    fee: body.fee ?? null,
    status: "approved",
    reviewed_by: req.auth_context.actor_id,
    reviewed_at: new Date(),
  } as any)
  res.status(201).json({ listing })
}
