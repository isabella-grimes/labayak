import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { agentStats, deleteAgent, deleteBlockers, getAgent, setAgentPassword, setAgentStatus } from "../../../../lib/agents"
import { WALLET_MODULE, WalletModuleService } from "../../../../modules/wallet"
import type { VendorUpdateAgentType } from "../../../validators/agencies"

const sellerOf = (req: AuthenticatedMedusaRequest) => (req as any).seller_context!.seller_id as string

/** GET /vendor/agents/:id — one of this department's agents: stats, wallet statement and top-ups. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { row } = await getAgent(req.scope, req.params.id, sellerOf(req))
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

/** POST /vendor/agents/:id { action: suspend | reactivate | password } */
export async function POST(req: AuthenticatedMedusaRequest<VendorUpdateAgentType>, res: MedusaResponse) {
  const { customer } = await getAgent(req.scope, req.params.id, sellerOf(req))
  const body = req.validatedBody
  if (body.action === "password") {
    await setAgentPassword(req.scope, customer, body.password)
  } else {
    await setAgentStatus(req.scope, customer, body.action === "suspend" ? "suspended" : "approved", body.action === "suspend" ? body.note ?? null : null)
  }
  res.json({ id: customer.id, done: body.action })
}

/** DELETE /vendor/agents/:id — only when nothing is open (wallet at zero, no live packages or open orders). */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { customer } = await getAgent(req.scope, req.params.id, sellerOf(req))
  await deleteAgent(req.scope, customer)
  res.json({ id: customer.id, object: "agent", deleted: true })
}
