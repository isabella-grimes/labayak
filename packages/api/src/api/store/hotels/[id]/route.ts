import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { hotelDetails, hotelOffers } from "../../../../lib/liteapi/catalog"
import type { StoreHotelDetailType } from "../../../validators/hotels"

/** GET /store/hotels/:id?checkin&checkout&rooms — hotel content + live room offers. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const q = req.validatedQuery as unknown as StoreHotelDetailType
  const [hotel, offers] = await Promise.all([
    hotelDetails(req.params.id, q.lang ?? "en"),
    hotelOffers(req.params.id, {
      checkin: q.checkin,
      checkout: q.checkout,
      occupancies: q.rooms.map((adults) => ({ adults })),
    }),
  ])
  res.json({ hotel, offers })
}
