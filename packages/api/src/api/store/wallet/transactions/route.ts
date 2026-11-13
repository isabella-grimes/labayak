import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { WALLET_MODULE, WalletModuleService } from "../../../../modules/wallet"

/** Full statement, paginated: ?limit=20&offset=0 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const walletService: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const limit = Math.min(Number(req.query.limit ?? 20), 100)
  const offset = Number(req.query.offset ?? 0)

  const [wallet] = await walletService.listWallets({
    customer_id: req.auth_context.actor_id,
  })
  if (!wallet) {
    return res.json({ transactions: [], count: 0, limit, offset })
  }

  const [transactions, count] = await walletService.listAndCountWalletTransactions(
    { wallet_id: wallet.id },
    { order: { created_at: "DESC" }, take: limit, skip: offset }
  )

  res.json({ transactions, count, limit, offset })
}
