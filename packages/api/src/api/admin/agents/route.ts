import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { agentStats, listAgents } from "../../../lib/agents"
import { listDepartments } from "../../../lib/departments"

/**
 * GET /admin/agents — every agent with its department, wallet, purchases and
 * customer sales. Read-only: departments create, suspend and delete agents.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [agents, departments] = await Promise.all([listAgents(req.scope), listDepartments(req.scope)])
  const stats = await agentStats(req.scope, agents.map((a) => a.id))
  const names = new Map(departments.map((d) => [d.id, d.name]))
  res.json({
    agents: agents.map((a) => ({ ...a, ...stats.get(a.id)!, department_name: a.department_id ? names.get(a.department_id) ?? null : null })),
  })
}
