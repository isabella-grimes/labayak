import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { approvalState, daysLeft } from "../../../../lib/provider-catalog/status"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"
import type { VendorRequestServiceTypesType } from "../../../validators/provider-catalog"

/** GET /vendor/provider/service-types — all active types and this provider's status for each. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const sellerId = (req as any).seller_context!.seller_id as string
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const [types, mine, sellers] = await Promise.all([
    svc.listServiceTypes({ is_active: true }, { order: { rank: "ASC" } }),
    svc.listProviderServiceTypes({ seller_id: sellerId }),
    query.graph({ entity: "seller", fields: ["status"], filters: { id: sellerId } }),
  ])
  const status = new Map(mine.map((m) => [m.service_type_id, m]))
  res.json({
    account_status: (sellers.data[0] as any)?.status ?? null,
    service_types: types.map((t) => ({
      ...t,
      provider_status: status.get(t.id)?.status ?? null,
      admin_note: status.get(t.id)?.admin_note ?? null,
      // approved | expired | frozen | requested | rejected | null
      state: approvalState(status.get(t.id)),
      valid_until: status.get(t.id)?.valid_until ?? null,
      days_left: daysLeft(status.get(t.id)),
      frozen_reason: status.get(t.id)?.frozen ? status.get(t.id)?.frozen_reason ?? null : null,
    })),
  })
}

/** POST /vendor/provider/service-types — apply for more service types (admin approves). */
export async function POST(
  req: AuthenticatedMedusaRequest<VendorRequestServiceTypesType>,
  res: MedusaResponse
) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const sellerId = (req as any).seller_context!.seller_id as string
  const ids = [...new Set(req.validatedBody.service_type_ids)]

  const [types, mine] = await Promise.all([
    svc.listServiceTypes({ id: ids, is_active: true }),
    svc.listProviderServiceTypes({ seller_id: sellerId }),
  ])
  const have = new Set(mine.map((m) => m.service_type_id))
  const toCreate = types.filter((t) => !have.has(t.id))
  if (toCreate.length) {
    await svc.createProviderServiceTypes(
      toCreate.map((t) => ({ seller_id: sellerId, service_type_id: t.id, status: "requested" as const }))
    )
  }
  // A rejected type can be requested again.
  const retry = mine.filter((m) => ids.includes(m.service_type_id) && m.status === "rejected")
  if (retry.length) {
    await svc.updateProviderServiceTypes(
      retry.map((m) => ({ id: m.id, status: "requested" as const, admin_note: null, reviewed_at: null, reviewed_by: null }))
    )
  }
  res.status(201).json({ requested: toCreate.length + retry.length })
}
