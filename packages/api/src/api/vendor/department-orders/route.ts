import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pkgService } from "../../../lib/packages"

/**
 * GET /vendor/department-orders — work Labayak assigned to this department:
 * the items to deliver, travellers, dates and who to contact.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const rows = await pkgService(req).listDepartmentOrders({ seller_id: sellerId }, { order: { created_at: "DESC" }, take: 500 })
  // Umrah or Hajj matters to departments (a Hajj visa is not an Umrah visa).
  const ids = [...new Set(rows.map((o) => o.package_id).filter(Boolean))]
  const pkgs = ids.length ? await pkgService(req).listUmrahPackages({ id: ids }, { select: ["id", "trip_type", "hajj_year"], withDeleted: true }) : []
  const trip = new Map(pkgs.map((p: any) => [p.id, { trip_type: p.trip_type ?? "umrah", hajj_year: p.hajj_year ?? null }]))
  // Departments see their own items only, without the agency's prices.
  res.json({
    department_orders: rows.map((o) => ({
      ...o,
      items: ((o.items as unknown as any[]) ?? []).map(({ unit_cost, ...i }) => i),
      ...(trip.get(o.package_id) ?? { trip_type: "umrah", hajj_year: null }),
    })),
  })
}
