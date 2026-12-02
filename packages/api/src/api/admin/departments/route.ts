import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { listAgents } from "../../../lib/agents"
import { listDepartmentRecords, listTeams } from "../../../lib/departments"
import { pkgService } from "../../../lib/packages"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"
import type { AdminCreateDepartmentType } from "../../validators/departments"

/**
 * GET /admin/departments — every department with its teams (and their
 * services, agents and orders) and the service types its teams sell. Teams
 * not yet placed in a department are listed under `unassigned`.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const [departments, teams, types, listings, orders, done, agents] = await Promise.all([
    listDepartmentRecords(req.scope),
    listTeams(req.scope),
    catalog.listServiceTypes({}, { select: ["id", "name", "name_ar", "department", "is_active"], order: { rank: "ASC" }, take: 1000 }),
    catalog.listServiceListings({}, { select: ["id", "seller_id", "status", "is_active"], take: 10000 }),
    pkgService(req).listDepartmentOrders({ status: ["assigned", "in_progress"] }, { select: ["id", "seller_id", "status"], take: 10000 }),
    pkgService(req).listDepartmentOrders({ status: "completed" }, { select: ["id", "seller_id"], take: 50000 }),
    listAgents(req.scope),
  ])
  const withStats = (t: (typeof teams)[number]) => ({
    ...t,
    services: listings.filter((l) => l.seller_id === t.id && l.status === "approved" && l.is_active).length,
    open_orders: orders.filter((o) => o.seller_id === t.id).length,
    completed_orders: done.filter((o) => o.seller_id === t.id).length,
    agents: agents.filter((a) => a.department_id === t.id).length,
  })
  const handles = new Set(departments.map((d) => d.handle))
  res.json({
    departments: departments.map((d) => ({
      ...d,
      service_types: types
        .filter((t) => (t as any).department === d.handle)
        .map((t) => ({ id: t.id, name: t.name, name_ar: t.name_ar, is_active: t.is_active })),
      teams: teams.filter((t) => t.department === d.handle).map(withStats),
    })),
    unassigned: teams.filter((t) => !t.department || !handles.has(t.department)).map(withStats),
  })
}

const slug = (name: string) =>
  name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40)

/** POST /admin/departments { name, name_ar?, handle? } — add a department. */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateDepartmentType>, res: MedusaResponse) {
  const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const { name, name_ar, handle: given } = req.validatedBody
  const handle = given || slug(name)
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(handle)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Use English letters in the department name")
  }
  const existing = await catalog.listDepartments({}, { take: 500 })
  if (existing.some((d) => d.handle === handle || d.name.toLowerCase() === name.toLowerCase())) {
    throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "A department with this name already exists")
  }
  const rank = Math.max(0, ...existing.map((d) => d.rank)) + 10
  const department = await catalog.createDepartments({ handle, name, name_ar: name_ar ?? null, rank, is_active: true })
  res.status(201).json({ department })
}
