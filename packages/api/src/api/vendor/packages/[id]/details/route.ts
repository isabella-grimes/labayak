import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { fullPackage, pkgService, providerPackageData } from "../../../../../lib/packages"
import type { ProviderPackageType } from "../../../../validators/packages"
import { providerOf } from "../../route"

/** POST /vendor/packages/:id/details — edit one of the provider's own packages. */
export async function POST(req: AuthenticatedMedusaRequest<ProviderPackageType>, res: MedusaResponse) {
  const provider = await providerOf(req)
  const svc = pkgService(req)
  const [p] = await svc.listUmrahPackages({ id: req.params.id, lead_seller_id: provider.id, source: "provider" })
  if (!p) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Package not found")
  if (req.validatedBody.seats_total < p.seats_sold) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `${p.seats_sold} seats are already booked`)
  }
  const { source, agency_customer_id, ...data } = providerPackageData(req.validatedBody, provider)
  const updated = await svc.updateUmrahPackages({ id: p.id, ...data } as any)
  res.json({ package: fullPackage(updated) })
}
