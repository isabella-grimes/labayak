import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { fullPackage, pkgService, requireAgency } from "../../../../../lib/packages"

/** The package the agency is building right now (created on first use). */
export async function currentDraft(req: MedusaRequest, create = true) {
  const agency = await requireAgency(req)
  const svc = pkgService(req)
  const [draft] = await svc.listUmrahPackages({ agency_customer_id: agency.id, status: "draft" }, { order: { created_at: "DESC" }, take: 1 })
  if (draft || !create) return { svc, agency, draft: draft ?? null }
  const created = await svc.createUmrahPackages({
    agency_customer_id: agency.id,
    agency_name: agency.company_name || [agency.first_name, agency.last_name].filter(Boolean).join(" ") || null,
    items: [] as any,
    status: "draft",
  } as any)
  return { svc, agency, draft: created }
}

/** GET /store/agent/packages/draft — the open draft, or null. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { draft } = await currentDraft(req, false)
  res.json({ package: draft ? fullPackage(draft) : null })
}
