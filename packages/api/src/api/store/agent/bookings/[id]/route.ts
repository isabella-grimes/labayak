import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { bookingView, pkgService, requireAgency } from "../../../../../lib/packages"
import { notify } from "../../../../../lib/notify"
import type { AgentUpdateBookingType } from "../../../../validators/packages"

/**
 * POST /store/agent/bookings/:id — the agency moves a paid booking on:
 * "documents" while collecting the customer's papers, then "with_provider"
 * to hand it to the lead provider.
 */
export async function POST(req: MedusaRequest<AgentUpdateBookingType>, res: MedusaResponse) {
  const agency = await requireAgency(req)
  const svc = pkgService(req)
  const [b] = await svc.listPackageBookings({ id: req.params.id, agency_customer_id: agency.id })
  if (!b) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Booking not found")
  if (b.payment_status !== "confirmed" || !["confirmed", "documents", "with_provider"].includes(b.status)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You can work on a booking once Labayak has confirmed its payment")
  }
  const updated = await svc.updatePackageBookings({
    id: b.id,
    status: req.validatedBody.status,
    agent_note: req.validatedBody.agent_note ?? b.agent_note,
  } as any)
  if (updated.status !== b.status && (updated.status === "documents" || updated.status === "with_provider")) {
    notify.agencyStep(req.scope, updated as any, updated.status)
  }
  res.json({ booking: bookingView(updated) })
}
