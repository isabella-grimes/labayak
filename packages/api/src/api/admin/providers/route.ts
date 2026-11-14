import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"

/**
 * GET /admin/providers?status=pending_approval|open|suspended
 * Providers (Mercur sellers) with the service types they applied for and how
 * many listings they have. Approving the account itself uses Mercur's
 * POST /admin/sellers/:id/approve.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const status = req.query.status as string | undefined

  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: ["id", "name", "email", "phone", "status", "created_at", "website_url"],
    filters: status ? { status } : {},
    pagination: { take: 200, order: { created_at: "DESC" } },
  } as any)

  const ids = sellers.map((s: any) => s.id)
  const [links, types, listings] = await Promise.all([
    ids.length ? svc.listProviderServiceTypes({ seller_id: ids }, { take: 2000 }) : Promise.resolve([] as any[]),
    svc.listServiceTypes({}, { take: 200 }),
    ids.length ? svc.listServiceListings({ seller_id: ids }, { take: 5000, select: ["id", "seller_id", "status"] }) : Promise.resolve([] as any[]),
  ])
  const typeById = new Map(types.map((t) => [t.id, t]))

  res.json({
    providers: sellers.map((s: any) => ({
      ...s,
      service_types: links
        .filter((l) => l.seller_id === s.id)
        .map((l) => ({
          id: l.id,
          service_type_id: l.service_type_id,
          name: typeById.get(l.service_type_id)?.name ?? l.service_type_id,
          status: l.status,
          admin_note: l.admin_note,
        })),
      listings: {
        total: listings.filter((l) => l.seller_id === s.id).length,
        pending: listings.filter((l) => l.seller_id === s.id && l.status === "pending").length,
      },
    })),
  })
}
