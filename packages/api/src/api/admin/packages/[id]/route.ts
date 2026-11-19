import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { fullPackage, pkgService } from "../../../../lib/packages"
import type { AdminUpdatePackageType } from "../../../validators/packages"

/** POST /admin/packages/:id — the super admin can publish, unpublish, feature or close any package. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdatePackageType>, res: MedusaResponse) {
  const svc = pkgService(req)
  const p = await svc.retrieveUmrahPackage(req.params.id)
  const { action } = req.validatedBody
  const update: Record<string, unknown> = { id: p.id }
  if (action === "publish") {
    // Only a package the agency already priced (cost per seat fixed) can go back on the site.
    if (p.status !== "unpublished" || p.cost_per_seat == null) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only a package the agency has published before can be put back on the site")
    }
    Object.assign(update, { status: "published", published_at: new Date() })
  } else if (action === "unpublish") {
    Object.assign(update, { status: "unpublished", featured: false })
  } else if (action === "close") {
    Object.assign(update, { status: "closed", featured: false })
  } else {
    if (p.status !== "published") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only a published package can be featured")
    update.featured = action === "feature"
  }
  res.json({ package: fullPackage(await svc.updateUmrahPackages(update as any)) })
}
