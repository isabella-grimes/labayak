import { withLock } from "../../../../lib/security"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getAgent } from "../../../../lib/agents"
import { notify } from "../../../../lib/notify"
import { WALLET_MODULE, WalletModuleService } from "../../../../modules/wallet"
import { approveTopupWorkflow, rejectTopupWorkflow } from "../../../../workflows/wallet"
import type { VendorReviewTopupType } from "../../../validators/agencies"

/**
 * POST /vendor/agent-topups/:id { action: approve | reject, note }
 * The agent's own team checks the bank transfer. Approving credits the
 * wallet through the wallet workflow (locked, with a ledger row).
 */
async function handlePost(req: AuthenticatedMedusaRequest<VendorReviewTopupType>, res: MedusaResponse) {
  const wallet: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const topup = await wallet.retrieveTopupRequest(req.params.id).catch(() => null)
  if (!topup) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Top-up not found")
  // Throws "not found" unless the agent belongs to this team.
  const { row } = await getAgent(req.scope, topup.customer_id, (req as any).seller_context!.seller_id)
  const input = { id: topup.id, reviewed_by: req.auth_context.actor_id, admin_note: req.validatedBody.note ?? null }
  if (req.validatedBody.action === "approve") {
    const { result } = await approveTopupWorkflow(req.scope).run({ input })
    notify.topupReviewed(req.scope, { email: row.email, phone: row.phone, amount: Number(topup.amount), approved: true, note: input.admin_note })
    return res.json(result)
  }
  const { result } = await rejectTopupWorkflow(req.scope).run({ input })
  notify.topupReviewed(req.scope, { email: row.email, phone: row.phone, amount: Number(topup.amount), approved: false, note: input.admin_note })
  res.json({ request: result })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: AuthenticatedMedusaRequest<VendorReviewTopupType>, res: MedusaResponse) {
  return withLock(req.scope, `topup:${req.params.id}`, () => handlePost(req, res))
}
