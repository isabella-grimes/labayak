import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { notify } from "../../../../lib/notify"
import { MedusaError } from "@medusajs/framework/utils"
import { fullPackage, pkgService } from "../../../../lib/packages"
import type { ProviderReviewPackageType } from "../../../validators/packages"

/**
 * POST /vendor/packages/:id { action, note } — the lead provider reviews an
 * agency's package: accept, reject (back to the agency with a note),
 * publish to the customer site, unpublish, feature.
 */
export async function POST(req: AuthenticatedMedusaRequest<ProviderReviewPackageType>, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const svc = pkgService(req)
  const [p] = await svc.listUmrahPackages({ id: req.params.id, lead_seller_id: sellerId })
  if (!p || p.status === "draft") throw new MedusaError(MedusaError.Types.NOT_FOUND, "Package not found")
  const { action, note } = req.validatedBody
  const update: Record<string, unknown> = { id: p.id }
  const not = (msg: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, msg)

  switch (action) {
    case "accept":
      if (p.status !== "submitted") throw not("Only a newly sent package can be accepted")
      Object.assign(update, { status: "accepted", provider_note: note ?? null, reviewed_at: new Date() })
      break
    case "reject":
      if (!["submitted", "accepted"].includes(p.status)) throw not("This package can't be sent back now")
      if (!note) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Tell the agency what to change")
      Object.assign(update, { status: "rejected", provider_note: note, reviewed_at: new Date(), featured: false })
      break
    case "publish":
      if (!["submitted", "accepted", "unpublished"].includes(p.status)) throw not("This package can't be published")
      if (p.departure_date && new Date(p.departure_date) < new Date()) throw not("The departure date has passed")
      Object.assign(update, { status: "published", published_at: new Date(), reviewed_at: p.reviewed_at ?? new Date() })
      break
    case "unpublish":
      if (p.status !== "published") throw not("This package isn't published")
      Object.assign(update, { status: "unpublished", featured: false })
      break
    case "feature":
    case "unfeature":
      if (p.status !== "published") throw not("Publish the package before featuring it")
      update.featured = action === "feature"
      break
  }
  const updated = await svc.updateUmrahPackages(update as any)
  if (action === "accept" || action === "reject" || (action === "publish" && p.status !== "unpublished")) {
    notify.packageReviewed(req.scope, updated, action)
  }
  res.json({ package: fullPackage(updated) })
}
