import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { HOTEL_BOOKING_MODULE, HotelBookingModuleService } from "../../../modules/hotel-booking"
import { markupPercent } from "../../../lib/liteapi/pricing"
import { isLiteApiConfigured, isLiteApiSandbox } from "../../../lib/liteapi/client"

/** GET /admin/hotel-bookings?status=confirmed — includes cost and margin for admins. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: HotelBookingModuleService = req.scope.resolve(HOTEL_BOOKING_MODULE)
  const customerService = req.scope.resolve(Modules.CUSTOMER)
  const status = req.query.status as string | undefined
  const limit = Math.min(Number(req.query.limit ?? 50), 200)
  const offset = Number(req.query.offset ?? 0)

  const [bookings, count] = await svc.listAndCountHotelBookings(
    status ? { status: status as any } : { status: ["confirmed", "cancelled", "failed"] as any },
    { order: { created_at: "DESC" }, take: limit, skip: offset }
  )

  const ids = [...new Set(bookings.map((b) => b.customer_id))]
  const customers = ids.length
    ? await customerService.listCustomers(
        { id: ids },
        { select: ["id", "email", "company_name", "first_name", "last_name"] }
      )
    : []
  const byId = new Map(customers.map((c) => [c.id, c]))

  res.json({
    bookings: bookings.map((b) => {
      const sell = Number(b.sell_amount)
      const net = Number(b.net_amount)
      // Refunds are proportional for agency and supplier, so the margin kept
      // shrinks by the same share. Quotes and failed bookings earn nothing.
      const kept =
        b.status === "confirmed"
          ? 1
          : b.status === "cancelled" && sell > 0
            ? 1 - Number(b.refund_amount ?? 0) / sell
            : 0
      return {
        ...b,
        net_amount: net,
        sell_amount: sell,
        refund_amount: b.refund_amount == null ? null : Number(b.refund_amount),
        margin: Math.round((sell - net) * kept * 100) / 100,
        customer: byId.get(b.customer_id) ?? null,
      }
    }),
    count,
    limit,
    offset,
    supplier: {
      name: "LiteAPI",
      configured: isLiteApiConfigured(),
      sandbox: isLiteApiSandbox(),
      markup_percent: markupPercent("b2b"),
      markup_percent_b2c: markupPercent("b2c"),
    },
  })
}
