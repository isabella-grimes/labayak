import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"
import type { AdminUpsertServiceTypeType } from "../../validators/provider-catalog"
import { assertDepartment } from "../../../lib/departments"

/** GET /admin/service-types — all types, including inactive ones. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const types = await svc.listServiceTypes({}, { order: { rank: "ASC" }, take: 200 })
  res.json({ service_types: types })
}

/** POST /admin/service-types — add a new kind of service, in one department. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminUpsertServiceTypeType>,
  res: MedusaResponse
) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const body = req.validatedBody
  if (!body.handle || !body.name) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "handle and name are required")
  }
  if (!body.department) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose the department whose teams sell this type")
  await assertDepartment(req.scope, body.department)
  const [dupe] = await svc.listServiceTypes({ handle: body.handle })
  if (dupe) {
    throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, `A service type "${body.handle}" already exists`)
  }
  const type = await svc.createServiceTypes({
    ...body,
    pricing_units: body.pricing_units ?? ["per_person"],
    fields: body.fields ?? [],
  } as any)
  res.status(201).json({ service_type: type })
}
