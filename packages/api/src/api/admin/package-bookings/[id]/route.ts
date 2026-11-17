import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { bookingView, pkgService } from "../../../../lib/packages"
import { notify } from "../../../../lib/notify"
import type { AdminReviewBookingType } from "../../../validators/packages"

/**
 * POST /admin/package-bookings/:id { action, note }
 *   confirm_payment  the money arrived: the agency can start on the booking
 *   reject_payment   send it back to the customer with a note
 *   cancel           cancel the booking and free its seats (refunds are made outside the system)
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminReviewBookingType>, res: MedusaResponse) {
  const svc = pkgService(req)
  const b = await svc.retrievePackageBooking(req.params.id)
  const { action, note } = req.validatedBody
  const update: Record<string, unknown> = { id: b.id }
  if (b.status === "cancelled") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This booking is cancelled")

  if (action === "confirm_payment") {
    if (b.payment_status !== "submitted") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is no payment waiting to be confirmed")
    Object.assign(update, { payment_status: "confirmed", status: "confirmed", admin_note: note ?? null, confirmed_by: req.auth_context.actor_id, confirmed_at: new Date() })
  } else if (action === "reject_payment") {
    if (b.payment_status !== "submitted") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is no payment waiting to be checked")
    if (!note) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add a note telling the customer what is wrong")
    Object.assign(update, { payment_status: "rejected", admin_note: note })
  } else {
    if (b.status === "completed") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A completed booking can't be cancelled")
    Object.assign(update, { status: "cancelled", admin_note: note ?? b.admin_note })
    const [p] = await svc.listUmrahPackages({ id: b.package_id })
    if (p) await svc.updateUmrahPackages({ id: p.id, seats_sold: Math.max(0, p.seats_sold - b.travellers) })
  }
  const updated = (await svc.updatePackageBookings(update as any)) as any
  if (action === "confirm_payment") notify.paymentConfirmed(req.scope, updated)
  else if (action === "reject_payment") notify.paymentRejected(req.scope, updated)
  else notify.bookingCancelled(req.scope, updated)
  res.json({ booking: bookingView(updated) })
}
