import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pkgService, sellerNames } from "../../../lib/packages"

/** GET /admin/department-orders?status= — every department's work, newest first. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const status = req.query.status as string | undefined
  const rows = await pkgService(req).listDepartmentOrders(status ? { status: status as any } : {}, { order: { created_at: "DESC" }, take: 500 })
  const names = await sellerNames(req, rows.map((r) => r.seller_id))
  res.json({ department_orders: rows.map((o) => ({ ...o, department_name: names.get(o.seller_id) ?? null })) })
}
