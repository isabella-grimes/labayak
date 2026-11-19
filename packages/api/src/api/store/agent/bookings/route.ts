import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { bookingView, pkgService, requireAgency } from "../../../../lib/packages"

/**
 * GET /store/agent/bookings — sales: customer bookings of this agency's
 * packages, with the agency's profit on each (credited to its wallet when
 * Labayak confirms the payment). The customer's contact details appear once
 * the payment is confirmed.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const agency = await requireAgency(req)
  const rows = await pkgService(req).listPackageBookings({ agency_customer_id: agency.id }, { order: { created_at: "DESC" }, take: 300 })
  res.json({
    bookings: rows.map((b) => {
      const paid = b.payment_status === "confirmed"
      return {
        ...bookingView(b),
        email: paid ? b.email : null,
        phone: paid ? b.phone : null,
        admin_note: undefined,
        profit_credited: Boolean(b.profit_credited_at),
        profit_transaction_id: undefined,
      }
    }),
  })
}
