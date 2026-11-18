import { Modules } from "@medusajs/framework/utils"
import { DEPARTMENT_KEY } from "../../../../lib/agents"
import { notify } from "../../../../lib/notify"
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

/** "I sent a bank transfer" — waits for the agent's department to confirm it. */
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

  // The department that owns this agent checks the transfer.
  const customer = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(req.auth_context.actor_id, { select: ["company_name", "email", "metadata"] })
  notify.topupSent(req.scope, {
    departmentId: ((customer.metadata as any)?.[DEPARTMENT_KEY] as string | undefined) ?? null,
    agency: customer.company_name || customer.email,
    amount: body.amount,
    reference: body.transfer_reference,
    bank: body.bank_name,
  })
  res.status(201).json({ topup })
}
