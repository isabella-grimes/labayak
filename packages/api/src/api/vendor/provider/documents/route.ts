import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"
import type { VendorSubmitDocumentType } from "../../../validators/provider-catalog"

/** GET /vendor/provider/documents — documents and licences this provider has sent. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const sellerId = (req as any).seller_context!.seller_id as string
  const documents = await svc.listProviderDocuments({ seller_id: sellerId }, { order: { created_at: "DESC" }, take: 200 })
  res.json({ documents })
}

/**
 * POST /vendor/provider/documents — send a document or licence for review
 * (for example to renew a service type whose approval has run out). The file
 * itself is uploaded first through /vendor/uploads.
 */
export async function POST(req: AuthenticatedMedusaRequest<VendorSubmitDocumentType>, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const sellerId = (req as any).seller_context!.seller_id as string
  const body = req.validatedBody
  if (!body.file_url && !body.licence_number) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Attach the document or enter the licence number")
  }
  if (body.service_type_id) {
    const [mine] = await svc.listProviderServiceTypes({ seller_id: sellerId, service_type_id: body.service_type_id })
    if (!mine) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "That service type isn't on your account")
    }
  }
  const document = await svc.createProviderDocuments({ ...body, seller_id: sellerId, status: "submitted" } as any)
  res.status(201).json({ document })
}
