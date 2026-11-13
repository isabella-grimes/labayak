import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { WALLET_MODULE, WalletModuleService } from "../../../../../modules/wallet"
import { adjustWalletWorkflow } from "../../../../../workflows/wallet"
import type { AdminAdjustWalletType } from "../../../../validators/wallet"

/** One agency's wallet with its statement. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const walletService: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const [wallet] = await walletService.listWallets({
    customer_id: req.params.customer_id,
  })
  const transactions = wallet
    ? await walletService.listWalletTransactions(
        { wallet_id: wallet.id },
        { order: { created_at: "DESC" }, take: 100 }
      )
    : []
  res.json({ wallet: wallet ?? null, transactions })
}

/** Manual credit or debit with a mandatory note (shows on the agency's statement). */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminAdjustWalletType>,
  res: MedusaResponse
) {
  const { result } = await adjustWalletWorkflow(req.scope).run({
    input: {
      customer_id: req.params.customer_id,
      type: req.validatedBody.type,
      amount: req.validatedBody.amount,
      note: req.validatedBody.note,
      created_by: req.auth_context.actor_id,
    },
  })
  res.json(result)
}
