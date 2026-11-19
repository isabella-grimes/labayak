import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { sendPrivateFile } from "../../../../../../lib/documents"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../../../modules/provider-catalog"

/** GET /vendor/provider/documents/:id/file — download one of this provider's own documents. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const sellerId = (req as any).seller_context!.seller_id as string
  const [doc] = await svc.listProviderDocuments({ id: req.params.id, seller_id: sellerId })
  if (!doc) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Document not found")
  if (doc.file_key) return sendPrivateFile(req.scope, res, doc.file_key, doc.file_name)
  if (doc.file_url) return res.redirect(doc.file_url)
  throw new MedusaError(MedusaError.Types.NOT_FOUND, "This document has no file")
}
