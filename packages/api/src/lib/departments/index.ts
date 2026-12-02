import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type { PackageItem } from "../packages"
import { PROVIDER_CATALOG_MODULE, type ProviderCatalogModuleService } from "../../modules/provider-catalog"

/**
 * Departments (Hotels, Flight ticketing, Visa, Transportation…) are records
 * the admin manages. Teams sit under them: in Mercur terms each team is a
 * seller with its own dashboard (the Team panel at /team), staff, services
 * and the orders the admin assigns to it. A team's department is kept in the
 * seller's metadata (department_type = the department's handle).
 *
 * Teams need no licences or time-limited approvals: a team may sell every
 * service type of its own department, and only those, unless the admin
 * freezes the team.
 */
export type DepartmentRecord = { id: string; handle: string; name: string; name_ar: string | null; is_active: boolean; rank: number }

export type Team = {
  id: string
  name: string
  email: string
  status: string
  /** The department's handle, or null for a team not yet placed in one. */
  department: string | null
  frozen: boolean
  frozen_reason: string | null
}

type Container = { resolve: (k: string) => any }

const catalog = (c: Container): ProviderCatalogModuleService => c.resolve(PROVIDER_CATALOG_MODULE)

export async function listDepartmentRecords(container: Container, opts: { activeOnly?: boolean } = {}): Promise<DepartmentRecord[]> {
  const rows = await catalog(container).listDepartments(opts.activeOnly ? { is_active: true } : {}, { order: { rank: "ASC" }, take: 200 })
  return rows.map((d) => ({ id: d.id, handle: d.handle, name: d.name, name_ar: d.name_ar ?? null, is_active: d.is_active, rank: d.rank }))
}

/** Throws unless a department with this handle exists. */
export async function assertDepartment(container: Container, handle: string) {
  const [dept] = await catalog(container).listDepartments({ handle })
  if (!dept) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose one of the departments")
  return dept
}

export async function listTeams(container: Container, filters: { id?: string | string[] } = {}): Promise<Team[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "seller",
    fields: ["id", "name", "email", "status", "metadata"],
    filters,
    pagination: { take: 500 },
  })
  return (data as any[]).map((s) => ({
    id: s.id,
    name: s.name,
    email: s.email,
    status: s.status,
    department: (s.metadata?.department_type as string | undefined) || null,
    frozen: Boolean(s.metadata?.frozen),
    frozen_reason: (s.metadata?.frozen_reason as string | undefined) ?? null,
  }))
}

export type SellBlock = "account" | "frozen" | "department" | null

/**
 * Whether a team may sell a service type right now, and if not why:
 *   account     the team isn't open (suspended, closed)
 *   frozen      the admin froze the team (or, from before, this one type)
 *   department  the type belongs to another department
 */
export async function teamAccess(container: Container, sellerIds?: string[]) {
  const svc = catalog(container)
  const [teams, types, frozenLinks] = await Promise.all([
    listTeams(container, sellerIds ? { id: sellerIds } : {}),
    svc.listServiceTypes({}, { select: ["id", "department"], take: 1000 }),
    svc.listProviderServiceTypes({ frozen: true, ...(sellerIds ? { seller_id: sellerIds } : {}) }, { select: ["seller_id", "service_type_id"], take: 10000 }),
  ])
  const teamById = new Map(teams.map((t) => [t.id, t]))
  const deptOfType = new Map(types.map((t) => [t.id, (t as any).department as string | null]))
  const frozenPairs = new Set(frozenLinks.map((l) => `${l.seller_id}:${l.service_type_id}`))
  const block = (sellerId: string, serviceTypeId: string): SellBlock => {
    const team = teamById.get(sellerId)
    if (!team || team.status !== "open") return "account"
    if (team.frozen || frozenPairs.has(`${sellerId}:${serviceTypeId}`)) return "frozen"
    const dept = deptOfType.get(serviceTypeId)
    if (!dept || dept !== team.department) return "department"
    return null
  }
  return { teams: teamById, block, canSell: (sellerId: string, serviceTypeId: string) => block(sellerId, serviceTypeId) === null }
}

/**
 * The team that should normally handle an item: a service belongs to the
 * team that lists it; GraceLink Travel flights and hotels go to a team in the
 * Flight ticketing and Hotels departments. The admin confirms or changes it.
 */
export function suggestTeam(item: PackageItem, teams: Team[]) {
  const open = teams.filter((d) => d.status === "open" && !d.frozen)
  if (item.kind === "service" && item.seller_id) return open.find((d) => d.id === item.seller_id)?.id ?? null
  if (item.kind === "flight") return open.find((d) => d.department === "flight")?.id ?? null
  if (item.kind === "hotel") return open.find((d) => d.department === "hotel")?.id ?? null
  return null
}
