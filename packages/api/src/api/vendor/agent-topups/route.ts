import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listAgents } from "../../../lib/agents"
import { WALLET_MODULE, WalletModuleService } from "../../../modules/wallet"

/** GET /vendor/agent-topups?status=pending — wallet top-ups sent by this department's agents. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const agents = await listAgents(req.scope, (req as any).seller_context!.seller_id)
  if (!agents.length) return res.json({ topups: [] })
  const status = req.query.status as string | undefined
  const wallet: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const topups = await wallet.listTopupRequests(
    { customer_id: agents.map((a) => a.id), ...(status ? { status: status as any } : {}) },
    { order: { created_at: "DESC" }, take: 200 }
  )
  const byId = new Map(agents.map((a) => [a.id, a]))
  res.json({ topups: topups.map((t) => ({ ...t, agent: byId.get(t.customer_id) ?? null })) })
}
