import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"

let cached: { at: number; data: Record<string, number> } | null = null

/**
 * GET /store/marketplace/stats — live numbers for the homepage. Real counts
 * from the database (cached for a minute), never hard-coded marketing figures.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  if (!cached || Date.now() - cached.at > 60_000) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
    const [{ data: sellers }, [, serviceTypes], listings, customers] = await Promise.all([
      query.graph({ entity: "seller", fields: ["id"], filters: { status: "open" } as any }),
      catalog.listAndCountServiceTypes({ is_active: true }, { take: 1 }),
      catalog.listServiceListings({ status: "approved", is_active: true }, { select: ["id", "fee", "managed", "provider_name", "frozen"], take: 5000 }),
      req.scope.resolve(Modules.CUSTOMER).listCustomers({ has_account: true }, { select: ["id", "metadata"], take: 5000 }),
    ])
    const priced = listings.filter((l) => l.fee != null && !(l as any).frozen)
    cached = {
      at: Date.now(),
      data: {
        providers: sellers.length + new Set(priced.filter((l) => l.managed).map((l) => l.provider_name)).size,
        services: priced.length,
        service_types: serviceTypes,
        agencies: customers.filter((c) => (c.metadata as any)?.account_type === "agency" && (c.metadata as any)?.agency_status === "approved").length,
      },
    }
  }
  res.json({ stats: cached.data })
}
