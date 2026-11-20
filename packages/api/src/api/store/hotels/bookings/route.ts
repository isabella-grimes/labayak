import { withLock } from "../../../../lib/security"
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { HOTEL_BOOKING_MODULE, HotelBookingModuleService } from "../../../../modules/hotel-booking"
import { bookHotelWorkflow } from "../../../../workflows/hotels"
import type { StoreBookHotelType } from "../../../validators/hotels"
import { publicBooking } from "../../../../lib/liteapi/public-booking"

/** GET /store/hotels/bookings — the agency's confirmed and cancelled bookings. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: HotelBookingModuleService = req.scope.resolve(HOTEL_BOOKING_MODULE)
  const bookings = await svc.listHotelBookings(
    { customer_id: req.auth_context.actor_id, status: ["confirmed", "cancelled"] },
    { order: { created_at: "DESC" }, take: 100 }
  )
  res.json({ bookings: bookings.map(publicBooking) })
}

/**
 * POST /store/hotels/bookings { quote_id, guests[], holder? }
 * Pays from the agency wallet and books the room.
 */
async function handlePost(req: AuthenticatedMedusaRequest<StoreBookHotelType>,
  res: MedusaResponse) {
  const body = req.validatedBody
  const customerId = req.auth_context.actor_id
  const customer = await req.scope
    .resolve(Modules.CUSTOMER)
    .retrieveCustomer(customerId, { select: ["id", "email", "first_name", "last_name", "company_name", "phone"] })

  const holder = body.holder ?? {
    firstName: customer.first_name || customer.company_name || "Agency",
    lastName: customer.last_name || "Labayak",
    email: customer.email,
    phone: customer.phone ?? undefined,
  }

  const { result } = await bookHotelWorkflow(req.scope).run({
    input: {
      booking_id: body.quote_id,
      customer_id: customerId,
      holder,
      guests: body.guests.map((g) => ({ ...g, email: g.email ?? customer.email })),
    },
  })

  res.status(201).json({ booking: publicBooking(result.booking), balance: result.balance })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: AuthenticatedMedusaRequest<StoreBookHotelType>,
  res: MedusaResponse) {
  return withLock(req.scope, `hotel-quote:${(req.validatedBody as any).quote_id}`, () => handlePost(req, res))
}
