import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { bookingView, pkgService } from "../../../lib/packages"

/**
 * GET /vendor/package-bookings — paid bookings of packages this provider
 * leads. Customer contact details appear once the agency hands a booking over.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const rows = await pkgService(req).listPackageBookings(
    { lead_seller_id: sellerId, payment_status: "confirmed" },
    { order: { created_at: "DESC" }, take: 300 }
  )
  res.json({
    bookings: rows.map((b) => {
      const mine = !b.agency_customer_id || ["with_provider", "completed"].includes(b.status)
      return { ...bookingView(b), own_package: !b.agency_customer_id, email: mine ? b.email : null, phone: mine ? b.phone : null, admin_note: undefined, payment_reference: undefined }
    }),
  })
}
