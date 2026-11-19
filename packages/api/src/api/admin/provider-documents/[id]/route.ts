import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { notify } from "../../../../lib/notify"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"
import type { AdminReviewDocumentType } from "../../../validators/provider-catalog"

/**
 * POST /admin/provider-documents/:id { status: accepted|rejected, admin_note }
 * Records the admin's decision on a document. To let the provider sell again
 * after an expiry, also set a new "valid until" date on the service type.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminReviewDocumentType>, res: MedusaResponse) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const before = await svc.retrieveProviderDocument(req.params.id)
  const doc = await svc.updateProviderDocuments({
    id: req.params.id,
    status: req.validatedBody.status,
    admin_note: req.validatedBody.admin_note ?? null,
    reviewed_by: req.auth_context.actor_id,
    reviewed_at: new Date(),
  } as any)
  if (before.status !== doc.status) notify.documentReviewed(req.scope, doc as any)
  const { file_key, ...view } = doc as any
  res.json({ document: { ...view, has_file: Boolean(file_key || view.file_url) } })
}
