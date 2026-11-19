import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { QUOTE_REQUEST_MODULE, QuoteRequestModuleService } from "../../../../modules/quote-request"
import type { AdminUpdateQuoteRequestType } from "../../../validators/quote-request"

/** POST /admin/quote-requests/:id — change status, or reply with a price. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateQuoteRequestType>, res: MedusaResponse) {
  const svc: QuoteRequestModuleService = req.scope.resolve(QUOTE_REQUEST_MODULE)
  await svc.retrieveQuoteRequest(req.params.id)
  const body = req.validatedBody
  const update: Record<string, unknown> = { id: req.params.id, handled_by: req.auth_context.actor_id, handled_at: new Date() }
  if (body.status) update.status = body.status
  if (body.quoted_amount !== undefined) update.quoted_amount = body.quoted_amount
  if (body.reply !== undefined) update.reply = body.reply
  // Sending a price moves the request to "quoted" unless a status was given.
  if (body.quoted_amount && !body.status) update.status = "quoted"
  const q = await svc.updateQuoteRequests(update as any)
  res.json({ quote_request: { ...q, quoted_amount: q.quoted_amount == null ? null : Number(q.quoted_amount) } })
}
