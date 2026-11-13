import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { WALLET_MODULE, WalletModuleService } from "../../../../modules/wallet"

/** Top-up requests for review: ?status=pending|approved|rejected&limit&offset */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const walletService: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const customerService = req.scope.resolve(Modules.CUSTOMER)

  const status = req.query.status as string | undefined
  const limit = Math.min(Number(req.query.limit ?? 20), 100)
  const offset = Number(req.query.offset ?? 0)

  const [topups, count] = await walletService.listAndCountTopupRequests(
    status ? { status: status as any } : {},
    { order: { created_at: "DESC" }, take: limit, skip: offset }
  )

  const customerIds = [...new Set(topups.map((t) => t.customer_id))]
  const customers = customerIds.length
    ? await customerService.listCustomers(
        { id: customerIds },
        { select: ["id", "email", "company_name", "first_name", "last_name"] }
      )
    : []
  const byId = new Map(customers.map((c) => [c.id, c]))

  res.json({
    topups: topups.map((t) => ({ ...t, customer: byId.get(t.customer_id) ?? null })),
    count,
    limit,
    offset,
  })
}
