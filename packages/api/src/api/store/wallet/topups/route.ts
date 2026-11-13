import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { WALLET_MODULE, WalletModuleService } from "../../../../modules/wallet"
import type { StoreCreateTopupType } from "../../../validators/wallet"

/** The agency's top-up requests (newest first). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const walletService: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const topups = await walletService.listTopupRequests(
    { customer_id: req.auth_context.actor_id },
    { order: { created_at: "DESC" }, take: 50 }
  )
  res.json({ topups })
}

/** "I sent a bank transfer" — waits for an admin to confirm it. */
export async function POST(
  req: AuthenticatedMedusaRequest<StoreCreateTopupType>,
  res: MedusaResponse
) {
  const walletService: WalletModuleService = req.scope.resolve(WALLET_MODULE)
  const body = req.validatedBody

  const duplicate = await walletService.listTopupRequests({
    customer_id: req.auth_context.actor_id,
    transfer_reference: body.transfer_reference,
    status: ["pending", "approved"],
  })
  if (duplicate.length) {
    return res.status(409).json({
      type: "duplicate_error",
      message: "A top-up with this transfer reference was already submitted",
    })
  }

  const topup = await walletService.createTopupRequests({
    customer_id: req.auth_context.actor_id,
    amount: body.amount,
    currency_code: "sar",
    bank_name: body.bank_name,
    transfer_reference: body.transfer_reference,
    transfer_date: body.transfer_date ? new Date(body.transfer_date) : null,
    receipt_url: body.receipt_url ?? null,
    note: body.note ?? null,
    status: "pending",
  })

  res.status(201).json({ topup })
}
