import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"
import type { AdminUpsertServiceTypeType } from "../../../validators/provider-catalog"
import { assertDepartment } from "../../../../lib/departments"

/** POST /admin/service-types/:id — edit a type, move it to another department, or switch it off (is_active: false). */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminUpsertServiceTypeType>,
  res: MedusaResponse
) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  await svc.retrieveServiceType(req.params.id)
  // The handle identifies the type in code paths (e.g. "visa"); keep it stable.
  const { handle: _ignored, ...update } = req.validatedBody
  // Moving a type moves who sells it: the new department's teams.
  if (update.department) await assertDepartment(req.scope, update.department)
  const type = await svc.updateServiceTypes({ id: req.params.id, ...update } as any)
  res.json({ service_type: type })
}
