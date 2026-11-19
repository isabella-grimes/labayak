import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WALLET_MODULE, WalletModuleService } from "../../../../../modules/wallet"

/** One agent's wallet with its statement (read-only: the admin monitors, the agent's department approves top-ups). */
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
