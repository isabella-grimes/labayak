import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { fullPackage, pkgService } from "../../../lib/packages"

/** GET /vendor/packages — packages agencies sent to this provider (never drafts). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const rows = await pkgService(req).listUmrahPackages(
    { lead_seller_id: sellerId, status: ["submitted", "accepted", "rejected", "published", "unpublished", "closed"] },
    { order: { submitted_at: "DESC" }, take: 300 }
  )
  res.json({ packages: rows.map(fullPackage) })
}
