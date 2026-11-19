import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"

/** GET /store/service-types — active service categories for menus and the quotation form. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const types = await svc.listServiceTypes(
    { is_active: true },
    { order: { rank: "ASC" }, select: ["id", "handle", "name", "name_ar", "description", "description_ar", "icon"] }
  )
  res.json({ service_types: types })
}
