import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { activeProviderIds, fullPackage, isBookable, pkgService } from "../../../../lib/packages"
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
      if (p.source === "provider") throw not("This is your own package: publish it directly")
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
      if (p.source === "provider") {
        if (!isBookable({ ...p, status: "published", seats_total: Math.max(p.seats_total, p.seats_sold + 1) })) throw not("The travel period has ended")
        if (!(await activeProviderIds(req)).has(sellerId)) {
          throw not("Your services need an approved, up-to-date service type before you can publish")
        }
      }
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
  res.json({ package: fullPackage(updated) })
}
