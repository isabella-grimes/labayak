import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"

/**
 * GET /vendor/provider-signup/service-types — public list of active service types,
 * shown on the provider signup form before any account exists.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const types = await svc.listServiceTypes(
    { is_active: true },
    { order: { rank: "ASC" }, select: ["id", "handle", "name", "name_ar", "description", "description_ar", "icon"] }
  )
  res.json({ service_types: types })
}

/** Public: the signup form loads this before the provider has an account. */
export const AUTHENTICATE = false
