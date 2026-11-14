import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { QUOTE_REQUEST_MODULE, QuoteRequestModuleService } from "../../../modules/quote-request"

/** GET /admin/quote-requests?status=new */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: QuoteRequestModuleService = req.scope.resolve(QUOTE_REQUEST_MODULE)
  const status = req.query.status as string | undefined
  const [rows, count] = await svc.listAndCountQuoteRequests(status ? { status: status as any } : {}, {
    order: { created_at: "DESC" },
    take: 300,
  })
  res.json({
    quote_requests: rows.map((q) => ({ ...q, quoted_amount: q.quoted_amount == null ? null : Number(q.quoted_amount) })),
    count,
  })
}
