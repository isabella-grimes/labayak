import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { fullPackage, pkgService, requireAgency, sellerNames } from "../../../../lib/packages"

/** GET /store/agent/packages — the agency's packages, newest first. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const agency = await requireAgency(req)
  const rows = await pkgService(req).listUmrahPackages({ agency_customer_id: agency.id }, { order: { created_at: "DESC" }, take: 200 })
  const names = await sellerNames(req, rows.map((r) => r.lead_seller_id))
  res.json({ packages: rows.map((p) => ({ ...fullPackage(p), lead_provider_name: p.lead_seller_id ? names.get(p.lead_seller_id) ?? null : null })) })
}
