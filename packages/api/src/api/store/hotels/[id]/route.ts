import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { hotelDetails, hotelOffers } from "../../../../lib/liteapi/catalog"
import type { StoreHotelDetailType } from "../../../validators/hotels"
import { markupPercent } from "../../../../lib/liteapi/pricing"
import { getRequestMode } from "../../../../lib/channels"

/** GET /store/hotels/:id?checkin&checkout&rooms — hotel content + live room offers. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const q = req.validatedQuery as unknown as StoreHotelDetailType
  const markup = markupPercent(await getRequestMode(req as any))
  const [hotel, offers] = await Promise.all([
    hotelDetails(req.params.id, q.lang ?? "en"),
    hotelOffers(req.params.id, {
      checkin: q.checkin,
      checkout: q.checkout,
      occupancies: q.rooms.map((r) => (r.children.length ? { adults: r.adults, children: r.children } : { adults: r.adults })),
      markup,
    }),
  ])
  res.json({ hotel, offers })
}
