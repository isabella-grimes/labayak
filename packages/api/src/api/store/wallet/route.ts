import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { WALLET_MODULE, WalletModuleService } from "../../../modules/wallet"

/** The signed-in agency's balance, latest movements, and where to transfer money. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context.actor_id
  const walletService: WalletModuleService = req.scope.resolve(WALLET_MODULE)

  const [wallet] = await walletService.listWallets({ customer_id: customerId })

  const transactions = wallet
    ? await walletService.listWalletTransactions(
        { wallet_id: wallet.id },
        { order: { created_at: "DESC" }, take: 10 }
      )
    : []

  const pending = await walletService.listTopupRequests(
    { customer_id: customerId, status: "pending" },
    { order: { created_at: "DESC" } }
  )

  res.json({
    wallet: {
      balance: wallet ? Number(wallet.balance) : 0,
      currency_code: wallet?.currency_code ?? "sar",
      pending_topups: pending.length,
      pending_amount: pending.reduce((sum, p) => sum + Number(p.amount), 0),
    },
    transactions,
    bank_accounts: bankAccounts(),
  })
}

/** Bank accounts agencies can transfer to, configured with LABAYAK_BANK_* env vars. */
function bankAccounts() {
  const name = process.env.LABAYAK_BANK_NAME
  if (!name) {
    return []
  }
  return [
    {
      bank_name: name,
      account_name: process.env.LABAYAK_BANK_ACCOUNT_NAME ?? "",
      iban: process.env.LABAYAK_BANK_IBAN ?? "",
      account_number: process.env.LABAYAK_BANK_ACCOUNT_NUMBER ?? "",
    },
  ]
}
