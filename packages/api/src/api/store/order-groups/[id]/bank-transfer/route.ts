import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { ORDER_TRANSFER_MODULE, OrderTransferModuleService } from "../../../../../modules/order-transfer"
import { labayakBankAccounts } from "../../../../../lib/bank"
import type { StoreSubmitOrderTransferType } from "../../../../validators/order-transfer"

async function ownTransfer(req: AuthenticatedMedusaRequest<any>) {
  const svc: OrderTransferModuleService = req.scope.resolve(ORDER_TRANSFER_MODULE)
  const [transfer] = await svc.listOrderTransfers({ order_group_id: req.params.id })
  if (!transfer || transfer.customer_id !== req.auth_context.actor_id) {
    return { svc, transfer: null }
  }
  return { svc, transfer }
}

const view = (t: any) =>
  t && {
    id: t.id,
    status: t.status,
    amount: Number(t.amount),
    currency_code: t.currency_code,
    bank_name: t.bank_name,
    transfer_reference: t.transfer_reference,
    transfer_date: t.transfer_date,
    note: t.note,
    submitted_at: t.submitted_at,
    admin_note: t.status === "rejected" ? t.admin_note : null,
  }

/** GET /store/order-groups/:id/bank-transfer — status and where to send the money. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { transfer } = await ownTransfer(req)
  res.json({ transfer: view(transfer), bank_accounts: transfer ? labayakBankAccounts() : [] })
}

/** POST /store/order-groups/:id/bank-transfer — "I've sent the money", with the reference. */
export async function POST(
  req: AuthenticatedMedusaRequest<StoreSubmitOrderTransferType>,
  res: MedusaResponse
) {
  const { svc, transfer } = await ownTransfer(req)
  if (!transfer) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This order isn't paid by bank transfer")
  }
  if (!["awaiting_transfer", "submitted", "rejected"].includes(transfer.status)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This transfer has already been checked")
  }
  const body = req.validatedBody
  const updated = await svc.updateOrderTransfers({
    id: transfer.id,
    bank_name: body.bank_name,
    transfer_reference: body.transfer_reference,
    transfer_date: body.transfer_date ?? null,
    note: body.note ?? null,
    status: "submitted",
    submitted_at: new Date(),
    admin_note: null,
  } as any)
  res.json({ transfer: view(updated) })
}
