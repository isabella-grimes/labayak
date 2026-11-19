import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pkgService, purchaseView } from "../../../lib/packages"

/** GET /admin/package-purchases?payment_status=submitted — packages agencies bought directly. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const ps = req.query.payment_status as string | undefined
  const rows = await pkgService(req).listPackagePurchases(ps ? { payment_status: ps as any } : {}, { order: { created_at: "DESC" }, take: 500 })
  res.json({ purchases: rows.map(purchaseView) })
}
