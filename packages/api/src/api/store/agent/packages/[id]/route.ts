import { withLock } from "../../../../../lib/security"
import { hajjDatesProblem } from "../../../../../lib/hajj"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { costPerSeat, fullPackage, pkgService, requireAgency, type PackageItem } from "../../../../../lib/packages"
import type { AgentUpdatePackageType } from "../../../../validators/packages"

export async function own(req: MedusaRequest) {
  const agency = await requireAgency(req)
  const svc = pkgService(req)
  const [pkg] = await svc.listUmrahPackages({ id: req.params.id, agency_customer_id: agency.id })
  if (!pkg) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Package not found")
  return { svc, pkg, agency }
}

const EDITABLE = ["draft", "unpublished", "rejected", "submitted", "accepted"]

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { pkg } = await own(req)
  res.json({ package: fullPackage(pkg) })
}

/**
 * POST /store/agent/packages/:id — edit the package (not while it is on the
 * customer site), remove an item, publish it to the customer site at the
 * agency's price per person, or take it off the site.
 *
 * Publishing fixes the cost per seat (per-person costs plus fixed costs shared
 * over the seats). The price must cover it: the difference is the agency's
 * profit on every seat sold, credited to its wallet.
 */
async function handlePost(req: MedusaRequest<AgentUpdatePackageType>, res: MedusaResponse) {
  const { svc, pkg } = await own(req)
  const { remove_item_id, action, ...fields } = req.validatedBody

  if (action === "unpublish") {
    if (pkg.status !== "published") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This package isn't on the customer site")
    const updated = await svc.updateUmrahPackages({ id: pkg.id, status: "unpublished", featured: false })
    return res.json({ package: fullPackage(updated) })
  }
  if (!EDITABLE.includes(pkg.status)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      pkg.status === "published" ? "Take the package off the customer site before changing it" : "This package can't be changed any more"
    )
  }

  const update: Record<string, unknown> = { id: pkg.id, ...fields }
  // An Umrah package carries no Hajj details.
  if (fields.trip_type === "umrah") Object.assign(update, { hajj_details: null, hajj_year: null })
  let items = ((pkg.items as unknown) as PackageItem[]) ?? []
  if (remove_item_id) {
    items = items.filter((i) => i.id !== remove_item_id)
    update.items = items
  }
  const next = { ...pkg, ...fields } as any
  if (next.departure_date && next.return_date && new Date(next.return_date) < new Date(next.departure_date)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "The return date must be after the departure date")
  }
  if (fields.seats_total !== undefined && fields.seats_total < pkg.seats_sold) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `${pkg.seats_sold} seats are already sold`)
  }

  if (action === "publish") {
    const missing = [
      !next.title && "a title",
      !next.origin_country && "the travellers' country",
      !next.departure_date && "the departure date",
      !next.return_date && "the return date",
      !(Number(next.price_per_person) > 0) && "your price per person",
      !(next.seats_total > 0) && "the number of seats",
      !items.length && "at least one flight, hotel or service",
    ].filter(Boolean)
    if (missing.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Before publishing, add ${missing.join(", ")}.`)
    }
    if (new Date(next.departure_date) < new Date()) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "The departure date is in the past")
    }
    if (next.trip_type === "hajj") {
      const problem = hajjDatesProblem(next.departure_date, next.return_date)
      if (problem) throw new MedusaError(MedusaError.Types.INVALID_DATA, problem)
      update.hajj_year = new Date(next.departure_date).getUTCFullYear()
    }
    const seatCost = costPerSeat(items, next.seats_total)
    if (Number(next.price_per_person) < seatCost) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Your price must be at least SAR ${seatCost.toFixed(2)} per person, the cost per seat for ${next.seats_total} seats.`
      )
    }
    Object.assign(update, { status: "published", cost_per_seat: seatCost, published_at: new Date(), featured: false })
  }

  const updated = await svc.updateUmrahPackages(update as any)
  res.json({ package: fullPackage(updated) })
}

/** DELETE /store/agent/packages/:id — discard a package that was never sold or bought. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { svc, pkg } = await own(req)
  if (!EDITABLE.includes(pkg.status) || pkg.seats_sold > 0) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only packages that were never sold can be deleted")
  }
  const [bought] = await svc.listPackagePurchases({ package_id: pkg.id })
  if (bought) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You bought this package, so it is kept for your records")
  await svc.softDeleteUmrahPackages(pkg.id)
  res.json({ id: pkg.id, deleted: true })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: MedusaRequest<AgentUpdatePackageType>, res: MedusaResponse) {
  return withLock(req.scope, `package:${req.params.id}`, () => handlePost(req, res))
}
