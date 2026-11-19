import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { customerBookingView as bookingView, pkgService } from "../../../lib/packages"

/** GET /store/package-bookings — the signed-in customer's package bookings. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const rows = await pkgService(req).listPackageBookings({ customer_id: req.auth_context.actor_id }, { order: { created_at: "DESC" }, take: 100 })
  res.json({ bookings: rows.map((b) => ({ ...bookingView(b), agent_note: undefined, provider_note: undefined })) })
}
