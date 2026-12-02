import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listDepartmentRecords, teamAccess } from "../../../../lib/departments"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"

/**
 * GET /vendor/provider/service-types — the team's department and the active
 * service types it sells. No licences or approvals: every type of the team's
 * own department is open to it unless the admin froze the team.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const sellerId = (req as any).seller_context!.seller_id as string
  const [access, departments] = await Promise.all([teamAccess(req.scope, [sellerId]), listDepartmentRecords(req.scope)])
  const team = access.teams.get(sellerId)
  const department = departments.find((d) => d.handle === team?.department) ?? null
  const types = department
    ? await svc.listServiceTypes({ is_active: true, department: department.handle } as any, { order: { rank: "ASC" } })
    : []
  res.json({
    account_status: team?.status ?? null,
    department: department ? { handle: department.handle, name: department.name, name_ar: department.name_ar } : null,
    frozen: team?.frozen ?? false,
    frozen_reason: team?.frozen ? team.frozen_reason : null,
    service_types: types.map((t) => {
      const block = access.block(sellerId, t.id)
      // approved | frozen; "account" while the team itself isn't open
      return { ...t, state: block === null ? "approved" : block === "frozen" ? "frozen" : block }
    }),
  })
}
