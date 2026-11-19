import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { searchHotels } from "../../../lib/liteapi/catalog"
import { isLiteApiSandbox } from "../../../lib/liteapi/client"
import type { StoreHotelSearchType } from "../../validators/hotels"
import { markupPercent } from "../../../lib/liteapi/pricing"
import { getRequestMode } from "../../../lib/channels"

/**
 * GET /store/hotels?city=makkah&checkin=2026-12-10&checkout=2026-12-12&rooms=2,2
 * Live availability near the Haram, priced for the site asking (net + markup).
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const q = req.validatedQuery as unknown as StoreHotelSearchType
  const hotels = await searchHotels({
    city: q.city,
    checkin: q.checkin,
    checkout: q.checkout,
    occupancies: q.rooms.map((r) => (r.children.length ? { adults: r.adults, children: r.children } : { adults: r.adults })),
    language: q.lang,
    markup: markupPercent(await getRequestMode(req as any)),
  })
  res.json({ hotels, count: hotels.length, sandbox: isLiteApiSandbox() })
}
