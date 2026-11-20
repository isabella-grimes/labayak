import { withLock } from "../../../../../lib/security"
import { activePlugin } from "../../../../../lib/plugins"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { notify } from "../../../../../lib/notify"
import { labayakBankAccounts } from "../../../../../lib/bank"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { customerBookingView, isBookable, pkgService } from "../../../../../lib/packages"
import { gatewayStatus } from "../../../../../lib/settings"
import type { StoreCreateBookingType } from "../../../../validators/packages"

/**
 * POST /store/packages/:id/bookings — a signed-in customer books seats.
 * The seats are held; the booking stays "pending" until the customer pays
 * and an admin confirms the payment (which credits the agency's profit).
 */
async function handlePost(req: AuthenticatedMedusaRequest<StoreCreateBookingType>, res: MedusaResponse) {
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
  if (body.payment_method === "card" && !gatewayStatus().pp_stripe_stripe && !(await activePlugin(req.scope, "moyasar"))) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Card payment isn't available at the moment")
  }
  if (body.payment_method === "bank_transfer" && !labayakBankAccounts().length) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Bank transfer isn't available at the moment")
  }
  const customer = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(req.auth_context.actor_id, { select: ["id", "email"] })
  const price = Number(p.price_per_person)
  const total = Math.round(price * body.travellers * 100) / 100
  // Departments' cost for these seats; the rest is the agency's profit,
  // credited to its wallet once Labayak confirms the payment.
  const costTotal = p.cost_per_seat == null ? null : Math.round(Number(p.cost_per_seat) * body.travellers * 100) / 100
  const booking = await svc.createPackageBookings({
    package_id: p.id,
    agency_customer_id: p.agency_customer_id,
    customer_id: customer.id,
    package_title: p.title,
    travellers: body.travellers,
    lead_name: body.lead_name,
    email: customer.email,
    phone: body.phone,
    nationality: body.nationality ?? null,
    notes: body.notes ?? null,
    price_per_person: price,
    total,
    cost_total: costTotal,
    agency_profit: costTotal == null ? null : Math.max(0, Math.round((total - costTotal) * 100) / 100),
    currency_code: p.currency_code,
    payment_method: body.payment_method,
    payment_status: "unpaid",
    status: "pending",
  } as any)
  await svc.updateUmrahPackages({ id: p.id, seats_sold: p.seats_sold + body.travellers })
  notify.bookingCreated(req.scope, booking as any, labayakBankAccounts() as any)
  res.status(201).json({ booking: customerBookingView(booking) })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: AuthenticatedMedusaRequest<StoreCreateBookingType>, res: MedusaResponse) {
  return withLock(req.scope, `package-seats:${req.params.id}`, () => handlePost(req, res))
}
