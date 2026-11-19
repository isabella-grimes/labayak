import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { agentStats, deleteAgent, deleteBlockers, getAgent, setAgentPassword, setAgentStatus, setAgentTeam } from "../../../../lib/agents"
import { listDepartments } from "../../../../lib/departments"
import { WALLET_MODULE, WalletModuleService } from "../../../../modules/wallet"
import type { AdminUpdateAgentType } from "../../../validators/agencies"

/** GET /admin/agents/:id — any agent: stats, wallet statement, top-ups and what blocks deleting it. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { row } = await getAgent(req.scope, req.params.id)
  const wallet: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const [w] = await wallet.listWallets({ customer_id: row.id })
  const [stats, transactions, topups, blockers] = await Promise.all([
    agentStats(req.scope, [row.id]),
    w ? wallet.listWalletTransactions({ wallet_id: w.id }, { order: { created_at: "DESC" }, take: 50 }) : Promise.resolve([]),
    wallet.listTopupRequests({ customer_id: row.id }, { order: { created_at: "DESC" }, take: 50 }),
    deleteBlockers(req.scope, row.id),
  ])
  res.json({ agent: { ...row, ...stats.get(row.id)! }, transactions, topups, delete_blockers: blockers })
}

/** POST /admin/agents/:id { action: suspend | reactivate | password | team } */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateAgentType>, res: MedusaResponse) {
  const { customer } = await getAgent(req.scope, req.params.id)
  const body = req.validatedBody
  if (body.action === "password") {
    await setAgentPassword(req.scope, customer, body.password)
  } else if (body.action === "team") {
    const teams = await listDepartments(req.scope)
    if (!teams.some((t) => t.id === body.team_id)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose one of the teams")
    await setAgentTeam(req.scope, customer, body.team_id)
  } else {
    await setAgentStatus(req.scope, customer, body.action === "suspend" ? "suspended" : "approved", body.action === "suspend" ? body.note ?? null : null)
  }
  res.json({ id: customer.id, done: body.action })
}

/** DELETE /admin/agents/:id — only when nothing is open (wallet at zero, no live packages or open orders). */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { customer } = await getAgent(req.scope, req.params.id)
  await deleteAgent(req.scope, customer)
  res.json({ id: customer.id, object: "agent", deleted: true })
}
