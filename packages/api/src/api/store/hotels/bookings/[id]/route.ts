import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { HOTEL_BOOKING_MODULE, HotelBookingModuleService } from "../../../../../modules/hotel-booking"
import { publicBooking } from "../../../../../lib/liteapi/public-booking"

/** GET /store/hotels/bookings/:id — a quote or booking owned by the agency. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: HotelBookingModuleService = req.scope.resolve(HOTEL_BOOKING_MODULE)
  const [booking] = await svc.listHotelBookings({
    id: req.params.id,
    customer_id: req.auth_context.actor_id,
  })
  if (!booking) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Booking not found")
  }
  res.json({ booking: publicBooking(booking) })
}
