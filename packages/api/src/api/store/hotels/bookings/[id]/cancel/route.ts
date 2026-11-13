import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { cancelHotelBooking } from "../../../../../../workflows/hotels"
import { publicBooking } from "../../../../../../lib/liteapi/public-booking"

/** POST /store/hotels/bookings/:id/cancel — cancels and refunds per the hotel's policy. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const booking = await cancelHotelBooking(req.scope, {
    booking_id: req.params.id,
    customer_id: req.auth_context.actor_id,
    cancelled_by: req.auth_context.actor_id,
  })
  res.json({ booking: publicBooking(booking) })
}
