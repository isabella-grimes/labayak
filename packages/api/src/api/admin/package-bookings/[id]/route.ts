import { withLock } from "../../../../lib/security"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { bookingView, creditAgencyProfit, pkgService } from "../../../../lib/packages"
import { notify } from "../../../../lib/notify"
import { applyWalletTransaction } from "../../../../workflows/wallet/utils/apply-transaction"
import type { AdminReviewBookingType } from "../../../validators/packages"

/**
 * POST /admin/package-bookings/:id { action, note }
 *   confirm_payment  the money arrived: the agency's profit goes to its wallet,
 *                    and the booking waits to be assigned to departments
 *   reject_payment   send it back to the customer with a note
 *   cancel           cancel the booking, free its seats, take back the agency's
 *                    profit and cancel the departments' work (customer refunds
 *                    are made outside the system)
 */
async function handlePost(req: AuthenticatedMedusaRequest<AdminReviewBookingType>, res: MedusaResponse) {
  const svc = pkgService(req)
  const b = await svc.retrievePackageBooking(req.params.id)
  const { action, note } = req.validatedBody
  const admin = req.auth_context.actor_id
  if (b.status === "cancelled") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This booking is cancelled")

  let updated: any
  if (action === "confirm_payment") {
    if (b.payment_status !== "submitted") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is no payment waiting to be confirmed")
    updated = await svc.updatePackageBookings({ id: b.id, payment_status: "confirmed", status: "confirmed", admin_note: note ?? null, confirmed_by: admin, confirmed_at: new Date() } as any)
    updated = await creditAgencyProfit(req.scope, updated, admin)
    notify.paymentConfirmed(req.scope, updated)
  } else if (action === "reject_payment") {
    if (b.payment_status !== "submitted") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is no payment waiting to be checked")
    if (!note) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add a note telling the customer what is wrong")
    updated = await svc.updatePackageBookings({ id: b.id, payment_status: "rejected", admin_note: note } as any)
    notify.paymentRejected(req.scope, updated)
  } else {
    if (b.status === "completed") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A completed booking can't be cancelled")
    if (b.profit_credited_at && b.agency_customer_id) {
      // Take the profit back; refused if the agency has already spent it.
      await applyWalletTransaction(req.scope as any, {
        customer_id: b.agency_customer_id,
        type: "debit",
        reason: "reversal",
        amount: Number(b.agency_profit),
        currency_code: b.currency_code,
        reference: b.id,
        note: `Booking cancelled: profit taken back`,
        created_by: admin,
      }).catch((e) => {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `The agency's profit could not be taken back: ${e.message}. Adjust its wallet first.`)
      })
    }
    const [p] = await svc.listUmrahPackages({ id: b.package_id })
    if (p) await svc.updateUmrahPackages({ id: p.id, seats_sold: Math.max(0, p.seats_sold - b.travellers) })
    const orders = await svc.listDepartmentOrders({ source_type: "booking", source_id: b.id })
    const open = orders.filter((o) => o.status !== "completed" && o.status !== "cancelled")
    if (open.length) await svc.updateDepartmentOrders(open.map((o) => ({ id: o.id, status: "cancelled", admin_note: note ?? "Booking cancelled" })) as any)
    updated = await svc.updatePackageBookings({ id: b.id, status: "cancelled", admin_note: note ?? b.admin_note } as any)
    notify.bookingCancelled(req.scope, updated)
    for (const o of open) notify.departmentOrderCancelled(req.scope, o as any)
  }
  res.json({ booking: bookingView(updated) })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: AuthenticatedMedusaRequest<AdminReviewBookingType>, res: MedusaResponse) {
  return withLock(req.scope, `package-booking:${req.params.id}`, () => handlePost(req, res))
}
