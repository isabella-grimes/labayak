import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { approvalState } from "../../../lib/provider-catalog/status"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"

/**
 * GET /store/services?type=visa&visa_kind=umrah
 * The public marketplace: approved, active, priced services from open
 * providers (or Labayak-managed). ?limit caps the list; other query keys
 * filter on listing details.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { type, limit, q, ...detailFilters } = req.query as Record<string, string>

  const types = await svc.listServiceTypes({ is_active: true, ...(type ? { handle: type } : {}) })
  if (!types.length) {
    return res.json({ services: [] })
  }
  const listings = await svc.listServiceListings(
    { service_type_id: types.map((t) => t.id), status: "approved", is_active: true },
    { take: 1000 }
  )

  const sellerIds = [...new Set(listings.map((l) => l.seller_id).filter(Boolean))] as string[]
  const { data: sellers } = sellerIds.length
    ? await query.graph({ entity: "seller", fields: ["id", "name", "status", "logo"], filters: { id: sellerIds } })
    : { data: [] as any[] }
  const openSellers = new Map<string, any>(sellers.filter((s: any) => s.status === "open").map((s: any) => [s.id, s] as [string, any]))
  const typeById = new Map(types.map((t) => [t.id, t]))
  // A provider's services sell only while their approval for that type is
  // live: approved, not frozen, and inside its time limit.
  const approvals = sellerIds.length ? await svc.listProviderServiceTypes({ seller_id: sellerIds }, { take: 5000 }) : []
  const live = new Set(approvals.filter((a) => approvalState(a) === "approved").map((a) => `${a.seller_id}:${a.service_type_id}`))

  const services = listings
    .filter((l) => l.fee != null && !l.frozen)
    .filter((l) => l.managed || (openSellers.has(l.seller_id!) && live.has(`${l.seller_id}:${l.service_type_id}`)))
    .filter((l) =>
      Object.entries(detailFilters).every(([k, v]) => String((l.details as any)?.[k] ?? "") === String(v))
    )
    .map((l) => ({
      id: l.id,
      type: typeById.get(l.service_type_id)?.handle,
      title: l.title,
      title_ar: l.title_ar,
      description: l.description,
      description_ar: l.description_ar,
      details: l.details,
      fee: Number(l.fee),
      currency_code: l.currency_code,
      pricing_unit: l.pricing_unit,
      provider: l.managed
        ? { name: l.provider_name, managed: true, logo: null }
        : { name: (openSellers.get(l.seller_id!) as any)?.name, managed: false, logo: (openSellers.get(l.seller_id!) as any)?.logo ?? null },
    }))
    .filter((s) => {
      const needle = (q ?? "").trim().toLowerCase()
      return !needle || [s.title, s.title_ar, s.provider.name].some((v) => (v ?? "").toLowerCase().includes(needle))
    })
    .sort((a, b) => a.fee - b.fee)

  const max = Math.min(Math.max(Number(limit) || 200, 1), 500)
  res.json({ services: services.slice(0, max), count: services.length })
}
