import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { isBookable, pkgService, publicPackage, travelWindow } from "../../../../lib/packages"
import { labayakBankAccounts } from "../../../../lib/bank"
import { gatewayStatus } from "../../../../lib/settings"

/** GET /store/packages/:id — one published package. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [p] = await pkgService(req).listUmrahPackages({ id: req.params.id, status: "published" })
  if (!p) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Package not found")
  res.json({
    package: { ...publicPackage(p), bookable: isBookable(p), travel_window: travelWindow(p) },
    payment: { card: gatewayStatus().pp_stripe_stripe, bank_transfer: labayakBankAccounts().length > 0 },
  })
}
