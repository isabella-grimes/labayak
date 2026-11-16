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
    if (!["submitted", "accepted", "unpublished"].includes(p.status)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This package can't be published")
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
