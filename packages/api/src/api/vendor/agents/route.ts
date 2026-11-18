import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { agentStats, createAgent, listAgents } from "../../../lib/agents"
import type { VendorCreateAgentType } from "../../validators/agencies"

const sellerOf = (req: AuthenticatedMedusaRequest) => (req as any).seller_context!.seller_id as string

/** GET /vendor/agents — the agents this department created, with wallet and sales. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const agents = await listAgents(req.scope, sellerOf(req))
  const stats = await agentStats(req.scope, agents.map((a) => a.id))
  res.json({ agents: agents.map((a) => ({ ...a, ...stats.get(a.id)! })) })
}

/** POST /vendor/agents — create an agent login (email + password) owned by this department. */
export async function POST(req: AuthenticatedMedusaRequest<VendorCreateAgentType>, res: MedusaResponse) {
  const customer = await createAgent(req.scope, req.validatedBody, { departmentId: sellerOf(req), memberId: req.auth_context.actor_id })
  res.status(201).json({ agent: { id: customer.id, email: customer.email, company_name: customer.company_name, status: "approved" } })
}
