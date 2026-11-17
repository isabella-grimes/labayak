import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pkgService } from "../../../lib/packages"

/**
 * GET /vendor/department-orders — work Labayak assigned to this department:
 * the items to deliver, travellers, dates and who to contact.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const rows = await pkgService(req).listDepartmentOrders({ seller_id: sellerId }, { order: { created_at: "DESC" }, take: 500 })
  // Departments see their own items only, without the agency's prices.
  res.json({
    department_orders: rows.map((o) => ({
      ...o,
      items: ((o.items as unknown as any[]) ?? []).map(({ unit_cost, ...i }) => i),
    })),
  })
}
