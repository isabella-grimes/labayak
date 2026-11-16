import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { bookingView, pkgService, requireAgency } from "../../../../lib/packages"

/**
 * GET /store/agent/bookings — customer bookings of this agency's packages.
 * The customer's contact details appear once the admin has confirmed payment.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const agency = await requireAgency(req)
  const rows = await pkgService(req).listPackageBookings({ agency_customer_id: agency.id }, { order: { created_at: "DESC" }, take: 300 })
  res.json({
    bookings: rows.map((b) => {
      const paid = b.payment_status === "confirmed"
      return { ...bookingView(b), email: paid ? b.email : null, phone: paid ? b.phone : null, admin_note: undefined }
    }),
  })
}
