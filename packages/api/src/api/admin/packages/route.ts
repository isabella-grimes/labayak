import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { fullPackage, pkgService, sellerNames } from "../../../lib/packages"

/** GET /admin/packages?status= — every package that has left draft. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const status = req.query.status as string | undefined
  const rows = await pkgService(req).listUmrahPackages(
    { status: status ? (status as any) : ["submitted", "accepted", "rejected", "published", "unpublished", "closed"] },
    { order: { created_at: "DESC" }, take: 500 }
  )
  const names = await sellerNames(req, rows.map((r) => r.lead_seller_id))
  res.json({ packages: rows.map((p) => ({ ...fullPackage(p), lead_provider_name: p.lead_seller_id ? names.get(p.lead_seller_id) ?? null : null })) })
}
