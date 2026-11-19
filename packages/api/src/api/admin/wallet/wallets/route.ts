import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { WALLET_MODULE, WalletModuleService } from "../../../../modules/wallet"

/** Agency balances, highest first. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const walletService: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const customerService = req.scope.resolve(Modules.CUSTOMER)
  const limit = Math.min(Number(req.query.limit ?? 50), 200)
  const offset = Number(req.query.offset ?? 0)

  const [wallets, count] = await walletService.listAndCountWallets(
    {},
    { order: { balance: "DESC" }, take: limit, skip: offset }
  )

  const customers = wallets.length
    ? await customerService.listCustomers(
        { id: wallets.map((w) => w.customer_id) },
        { select: ["id", "email", "company_name", "first_name", "last_name"] }
      )
    : []
  const byId = new Map(customers.map((c) => [c.id, c]))

  res.json({
    wallets: wallets.map((w) => ({ ...w, customer: byId.get(w.customer_id) ?? null })),
    count,
    limit,
    offset,
  })
}
