import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { bookingView, isBookable, pkgService, travelWindow } from "../../../../../lib/packages"
import { labayakBankAccounts } from "../../../../../lib/bank"
import { gatewayStatus } from "../../../../../lib/settings"
import type { StoreCreateBookingType } from "../../../../validators/packages"

/**
 * POST /store/packages/:id/bookings — a signed-in customer books seats.
 * The seats are held; the booking stays "pending" until the customer pays
 * and an admin confirms the payment.
 */
export async function POST(req: AuthenticatedMedusaRequest<StoreCreateBookingType>, res: MedusaResponse) {
  const svc = pkgService(req)
  const body = req.validatedBody
  const [p] = await svc.listUmrahPackages({ id: req.params.id, status: "published" })
  if (!p || !isBookable(p)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This package can't be booked any more")
  }
  const left = p.seats_total - p.seats_sold
  if (body.travellers > left) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Only ${left} seats are left on this package`)
  }
  if (body.payment_method === "card" && !gatewayStatus().pp_stripe_stripe) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Card payment isn't available at the moment")
  }
  if (body.payment_method === "bank_transfer" && !labayakBankAccounts().length) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Bank transfer isn't available at the moment")
  }
  const window = travelWindow(p)
  if (window) {
    if (!body.travel_date) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose your travel date")
    if (body.travel_date < window.from || body.travel_date > window.until) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Choose a travel date between ${window.from} and ${window.until}`)
    }
  }
  const customer = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(req.auth_context.actor_id, { select: ["id", "email"] })
  const price = Number(p.price_per_person)
  const booking = await svc.createPackageBookings({
    package_id: p.id,
    agency_customer_id: p.agency_customer_id,
    lead_seller_id: p.lead_seller_id,
    customer_id: customer.id,
    package_title: p.title,
    travellers: body.travellers,
    travel_date: window && body.travel_date ? new Date(`${body.travel_date}T00:00:00Z`) : null,
    lead_name: body.lead_name,
    email: customer.email,
    phone: body.phone,
    nationality: body.nationality ?? null,
    notes: body.notes ?? null,
    price_per_person: price,
    total: Math.round(price * body.travellers * 100) / 100,
    currency_code: p.currency_code,
    payment_method: body.payment_method,
    payment_status: "unpaid",
    status: "pending",
  } as any)
  await svc.updateUmrahPackages({ id: p.id, seats_sold: p.seats_sold + body.travellers })
  res.status(201).json({ booking: bookingView(booking) })
}
