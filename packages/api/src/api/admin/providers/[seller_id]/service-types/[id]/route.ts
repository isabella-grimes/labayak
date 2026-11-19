import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../../../modules/provider-catalog"
import { approvalState, endOfDay } from "../../../../../../lib/provider-catalog/status"
import { notify } from "../../../../../../lib/notify"
import type { AdminReviewProviderTypeType } from "../../../../../validators/provider-catalog"

/** POST /admin/providers/:seller_id/service-types/:id — approve or reject a provider's
 * service type, set or extend its time limit (valid_until), or freeze it. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminReviewProviderTypeType>,
  res: MedusaResponse
) {
  const svc: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const [link] = await svc.listProviderServiceTypes({ id: req.params.id, seller_id: req.params.seller_id })
  if (!link) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Service type application not found")
  }
  const body = req.validatedBody
  const update: Record<string, unknown> = {
    id: link.id,
    reviewed_by: req.auth_context.actor_id,
    reviewed_at: new Date(),
  }
  if (body.status) {
    update.status = body.status
    update.admin_note = body.admin_note ?? null
  }
  // "Valid until" is a day: the approval lasts through the end of it.
  if (body.valid_until !== undefined) {
    update.valid_until = body.valid_until ? endOfDay(body.valid_until) : null
  }
  if (body.frozen !== undefined) {
    update.frozen = body.frozen
    update.frozen_reason = body.frozen ? body.frozen_reason ?? null : null
  }
  const updated = await svc.updateProviderServiceTypes(update as any)
  const [type] = await svc.listServiceTypes({ id: link.service_type_id })
  notify.serviceTypeChanged(req.scope, link.seller_id, type?.name ?? "Service type", {
    status: body.status && body.status !== link.status ? body.status : undefined,
    frozen: body.frozen !== undefined && body.frozen !== link.frozen ? body.frozen : undefined,
    valid_until: body.valid_until !== undefined ? (updated.valid_until as any) : undefined,
    note: body.status ? body.admin_note ?? null : body.frozen ? body.frozen_reason ?? null : null,
  })
  res.json({ provider_service_type: { ...updated, state: approvalState(updated) } })
}
