import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { deleteSellersWorkflow } from "@mercurjs/core/workflows"
import { listAgents } from "../../../../lib/agents"
import { pkgService } from "../../../../lib/packages"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"
import type { AdminUpdateTeamType } from "../../../validators/departments"
import { activeDepartment, sellerService } from "../route"

/**
 * POST /admin/teams/:id { name?, department? } — rename a team or move it to
 * another department. After a move it sells the new department's services;
 * its listings of the old department's types leave the marketplace.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateTeamType>, res: MedusaResponse) {
  const svc = sellerService(req)
  const [seller] = await svc.listSellers({ id: req.params.id })
  if (!seller) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Team not found")
  const { name, department } = req.validatedBody
  const dept = department ? await activeDepartment(req, department) : null
  const [updated] = await svc.updateSellers([
    {
      id: seller.id,
      ...(name ? { name } : {}),
      metadata: { ...(seller.metadata ?? {}), is_department: true, ...(dept ? { department_type: dept.handle } : {}) },
    },
  ])
  res.json({ team: { id: updated.id, name: updated.name, department: updated.metadata?.department_type ?? null } })
}

/**
 * DELETE /admin/teams/:id — only when the team has no agents and
 * no open orders. Its services leave the marketplace and the logins of staff
 * who belong to no other team are removed. Past orders keep its name.
 */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc = sellerService(req)
  const [seller] = await svc.listSellers({ id: req.params.id })
  if (!seller) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Team not found")
  const [agents, open] = await Promise.all([
    listAgents(req.scope, seller.id),
    pkgService(req).listDepartmentOrders({ seller_id: seller.id, status: ["assigned", "in_progress"] }, { select: ["id"], take: 1 }),
  ])
  const reasons: string[] = []
  if (agents.length) reasons.push(`it still has ${agents.length} agent(s); the team must delete them first`)
  if (open.length) reasons.push("it has orders not yet completed")
  if (reasons.length) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `This team can't be deleted yet: ${reasons.join("; ")}.`)

  // Take its services off the marketplace.
  const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const listings = await catalog.listServiceListings({ seller_id: seller.id }, { select: ["id"], take: 10000 })
  if (listings.length) await catalog.updateServiceListings(listings.map((l) => ({ id: l.id, is_active: false })))

  // Staff logins that belong only to this team go with it.
  const links: any[] = await svc.listSellerMembers({ seller_id: seller.id }, { relations: ["member"] })
  await deleteSellersWorkflow(req.scope).run({ input: { ids: [seller.id] } })
  const auth = req.scope.resolve(Modules.AUTH)
  for (const link of links) {
    const others = await svc.listSellerMembers({ member_id: link.member_id })
    if (others.some((o: any) => o.seller_id !== seller.id)) continue
    const ids = await auth.listProviderIdentities({ provider: "emailpass", entity_id: link.member?.email })
    const authIds = [...new Set(ids.map((i: any) => i.auth_identity_id).filter(Boolean))] as string[]
    if (authIds.length) await auth.deleteAuthIdentities(authIds)
    await svc.softDeleteMembers([link.member_id]).catch(() => undefined)
  }
  res.json({ id: seller.id, object: "team", deleted: true })
}
