import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pkgService, purchaseView, requireAgency } from "../../../../lib/packages"

/** GET /store/agent/purchases — packages the agency bought, newest first. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const agency = await requireAgency(req)
  const rows = await pkgService(req).listPackagePurchases({ agency_customer_id: agency.id }, { order: { created_at: "DESC" }, take: 500 })
  res.json({ purchases: rows.map(purchaseView) })
}
