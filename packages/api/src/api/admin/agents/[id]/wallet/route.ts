import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getAgent } from "../../../../../lib/agents"
import { adjustWalletWorkflow } from "../../../../../workflows/wallet"
import type { AdminAdjustWalletType } from "../../../../validators/agencies"

/**
 * POST /admin/agents/:id/wallet { type: credit | debit, amount, note }
 * A manual correction. Goes through the wallet workflow (per-agent lock, a
 * ledger row with the note on the agent's statement); a debit can't take the
 * balance below zero.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminAdjustWalletType>, res: MedusaResponse) {
  const { row } = await getAgent(req.scope, req.params.id)
  const { result } = await adjustWalletWorkflow(req.scope).run({
    input: { customer_id: row.id, ...req.validatedBody, created_by: req.auth_context.actor_id },
  })
  res.json({ transaction: result })
}
