import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { bookingView, pkgService, sellerNames } from "../../../lib/packages"

/** GET /admin/package-bookings?payment_status=submitted — all package bookings. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc = pkgService(req)
  const ps = req.query.payment_status as string | undefined
  const rows = await svc.listPackageBookings(ps ? { payment_status: ps as any } : {}, { order: { created_at: "DESC" }, take: 500 })
  const pkgs = rows.length ? await svc.listUmrahPackages({ id: [...new Set(rows.map((r) => r.package_id))] }, { select: ["id", "agency_name"], take: 500 }) : []
  const agency = new Map(pkgs.map((p) => [p.id, p.agency_name]))
  const names = await sellerNames(req, rows.map((r) => r.lead_seller_id))
  res.json({
    bookings: rows.map((b) => ({
      ...bookingView(b),
      agency_name: agency.get(b.package_id) ?? null,
      lead_provider_name: b.lead_seller_id ? names.get(b.lead_seller_id) ?? null : null,
    })),
  })
}
