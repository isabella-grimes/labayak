import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listAgents } from "../../../lib/agents"
import { listDepartments } from "../../../lib/departments"
import { WALLET_MODULE, WalletModuleService } from "../../../modules/wallet"

/** GET /admin/agent-topups?status=pending — every agent's wallet top-ups, with the agent and its team. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const status = req.query.status as string | undefined
  const wallet: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const [topups, agents, teams] = await Promise.all([
    wallet.listTopupRequests(status ? { status: status as any } : {}, { order: { created_at: "DESC" }, take: 300 }),
    listAgents(req.scope),
    listDepartments(req.scope),
  ])
  const byId = new Map(agents.map((a) => [a.id, a]))
  const names = new Map(teams.map((t) => [t.id, t.name]))
  res.json({
    topups: topups.map((t) => {
      const agent = byId.get(t.customer_id) ?? null
      return { ...t, agent, team_name: agent?.department_id ? names.get(agent.department_id) ?? null : null }
    }),
  })
}
