import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { notify } from "../../../../../lib/notify"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { activeProviderIds, fullPackage, pkgService, requireAgency, type PackageItem } from "../../../../../lib/packages"
import type { AgentUpdatePackageType } from "../../../../validators/packages"

async function own(req: MedusaRequest) {
  const agency = await requireAgency(req)
  const svc = pkgService(req)
  const [pkg] = await svc.listUmrahPackages({ id: req.params.id, agency_customer_id: agency.id })
  if (!pkg) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Package not found")
  return { svc, pkg }
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { pkg } = await own(req)
  res.json({ package: fullPackage(pkg) })
}

/**
 * POST /store/agent/packages/:id — edit a draft (or a rejected package),
 * remove an item, and submit it to the lead provider.
 */
export async function POST(req: MedusaRequest<AgentUpdatePackageType>, res: MedusaResponse) {
  const { svc, pkg } = await own(req)
  if (!["draft", "rejected"].includes(pkg.status)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This package has been sent to the provider and can't be changed. Ask the provider to send it back.")
  }
  const { remove_item_id, submit, ...fields } = req.validatedBody
  const update: Record<string, unknown> = { id: pkg.id, ...fields }
  let items = ((pkg.items as unknown) as PackageItem[]) ?? []
  if (remove_item_id) {
    items = items.filter((i) => i.id !== remove_item_id)
    update.items = items
  }
  if (fields.lead_seller_id) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "seller", fields: ["id", "status"], filters: { id: fields.lead_seller_id } })
    if ((data[0] as any)?.status !== "open" || !(await activeProviderIds(req)).has(fields.lead_seller_id)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose an approved provider")
    }
  }
  const next = { ...pkg, ...fields } as any
  if (next.departure_date && next.return_date && new Date(next.return_date) < new Date(next.departure_date)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "The return date must be after the departure date")
  }
  if (submit) {
    const missing = [
      !next.title && "a title",
      !next.origin_country && "the travellers' country",
      !next.departure_date && "the departure date",
      !next.return_date && "the return date",
      !(Number(next.price_per_person) > 0) && "the price per person",
      !(next.seats_total > 0) && "the number of seats",
      !next.lead_seller_id && "the provider to send it to",
      !items.length && "at least one flight, hotel or service",
    ].filter(Boolean)
    if (missing.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Before sending, add ${missing.join(", ")}.`)
    }
    if (new Date(next.departure_date) < new Date()) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "The departure date is in the past")
    }
    update.status = "submitted"
    update.submitted_at = new Date()
    update.provider_note = null
  }
  const updated = await svc.updateUmrahPackages(update as any)
  if (update.status === "submitted") notify.packageSubmitted(req.scope, updated)
  res.json({ package: fullPackage(updated) })
}

/** DELETE /store/agent/packages/:id — discard a draft or rejected package. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { svc, pkg } = await own(req)
  if (!["draft", "rejected"].includes(pkg.status)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only drafts can be deleted")
  }
  await svc.softDeleteUmrahPackages(pkg.id)
  res.json({ id: pkg.id, deleted: true })
}
