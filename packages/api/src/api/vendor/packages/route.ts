import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { fullPackage, pkgService, providerPackageData } from "../../../lib/packages"
import type { ProviderPackageType } from "../../validators/packages"

/**
 * GET /vendor/packages — packages agencies sent to this provider (never
 * drafts) and the provider's own packages.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const rows = await pkgService(req).listUmrahPackages(
    { lead_seller_id: sellerId, status: ["submitted", "accepted", "rejected", "published", "unpublished", "closed"] },
    { order: { created_at: "DESC" }, take: 500 }
  )
  res.json({ packages: rows.map(fullPackage) })
}

export async function providerOf(req: AuthenticatedMedusaRequest) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const { data } = await req.scope
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "seller", fields: ["id", "name"], filters: { id: sellerId } })
  if (!data[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Provider not found")
  return { id: sellerId, name: (data[0] as any).name as string }
}

/**
 * POST /vendor/packages — the provider adds its own package, for example
 * one it sells on Nusuk Umrah. It is saved unpublished; the provider
 * publishes it with POST /vendor/packages/:id { action: "publish" }.
 */
export async function POST(req: AuthenticatedMedusaRequest<ProviderPackageType>, res: MedusaResponse) {
  const provider = await providerOf(req)
  const svc = pkgService(req)
  const body = req.validatedBody
  if (body.source_url) {
    const [dup] = await svc.listUmrahPackages({ lead_seller_id: provider.id, source_url: body.source_url, status: ["published", "unpublished"] })
    if (dup) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "You have already imported this Nusuk package")
  }
  const created = await svc.createUmrahPackages({ ...providerPackageData(body, provider), status: "unpublished" } as any)
  res.status(201).json({ package: fullPackage(created) })
}
