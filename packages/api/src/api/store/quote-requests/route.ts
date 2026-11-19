import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { QUOTE_REQUEST_MODULE, QuoteRequestModuleService } from "../../../modules/quote-request"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"
import { getRequestMode } from "../../../lib/channels"
import type { StoreCreateQuoteRequestType } from "../../validators/quote-request"

const view = (q: any) => ({
  id: q.id,
  trip_type: q.trip_type ?? "umrah",
  services: q.services,
  travellers: q.travellers,
  arrival_date: q.arrival_date,
  departure_date: q.departure_date,
  notes: q.notes,
  status: q.status,
  quoted_amount: q.quoted_amount == null ? null : Number(q.quoted_amount),
  currency_code: q.currency_code,
  reply: q.reply,
  created_at: q.created_at,
})

/** GET /store/quote-requests — the signed-in buyer's own requests and replies. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customerId = (req as any).auth_context?.actor_id as string | undefined
  if (!customerId) {
    return res.json({ quote_requests: [] })
  }
  const svc: QuoteRequestModuleService = req.scope.resolve(QUOTE_REQUEST_MODULE)
  const mine = await svc.listQuoteRequests({ customer_id: customerId }, { order: { created_at: "DESC" }, take: 100 })
  res.json({ quote_requests: mine.map(view) })
}

/**
 * POST /store/quote-requests — anyone can ask for a quotation (signed in or
 * not). The site it came from is taken from the publishable key.
 */
export async function POST(req: MedusaRequest<StoreCreateQuoteRequestType>, res: MedusaResponse) {
  const body = req.validatedBody
  if (body.arrival_date && body.departure_date && body.departure_date < body.arrival_date) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Departure must be after arrival")
  }
  const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const types = await catalog.listServiceTypes({ is_active: true }, { select: ["handle"] })
  const known = new Set(types.map((t) => t.handle))
  const services = [...new Set(body.services)].filter((h) => known.has(h))
  if (!services.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose at least one service")
  }

  const svc: QuoteRequestModuleService = req.scope.resolve(QUOTE_REQUEST_MODULE)
  const created = await svc.createQuoteRequests({
    ...body,
    services,
    channel: await getRequestMode(req as any),
    customer_id: (req as any).auth_context?.actor_id ?? null,
    status: "new",
  } as any)
  res.status(201).json({ quote_request: view(created) })
}
