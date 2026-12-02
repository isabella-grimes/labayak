import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { agentStats, createAgent, listAgents } from "../../../lib/agents"
import { listDepartmentRecords, listTeams } from "../../../lib/departments"
import type { AdminCreateAgentType } from "../../validators/agencies"

/**
 * GET /admin/agents — every agent with its team, wallet, purchases and
 * customer sales. Teams look after their own agents; the admin can do
 * everything a team can, for any agent.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [agents, teams, departments] = await Promise.all([listAgents(req.scope), listTeams(req.scope), listDepartmentRecords(req.scope)])
  const deptNames = new Map(departments.map((d) => [d.handle, d.name]))
  const stats = await agentStats(req.scope, agents.map((a) => a.id))
  const names = new Map(teams.map((d) => [d.id, d.name]))
  res.json({
    agents: agents.map((a) => ({ ...a, ...stats.get(a.id)!, department_name: a.department_id ? names.get(a.department_id) ?? null : null })),
    teams: teams.map((t) => ({ id: t.id, name: t.name, status: t.status, department: t.department, department_name: t.department ? deptNames.get(t.department) ?? null : null })),
  })
}

/** POST /admin/agents — create an agent login for a team. */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateAgentType>, res: MedusaResponse) {
  const { team_id, ...input } = req.validatedBody
  const teams = await listTeams(req.scope)
  if (!teams.some((t) => t.id === team_id)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose one of the teams")
  const customer = await createAgent(req.scope, input, { departmentId: team_id, memberId: req.auth_context.actor_id })
  res.status(201).json({ agent: { id: customer.id, email: customer.email, company_name: customer.company_name, status: "approved" } })
}
