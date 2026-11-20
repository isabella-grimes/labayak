import { withLock } from "../../../../lib/security"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { capturePaymentWorkflow } from "@medusajs/medusa/core-flows"
import { ORDER_TRANSFER_MODULE, OrderTransferModuleService } from "../../../../modules/order-transfer"
import { BANK_TRANSFER_PROVIDER_ID } from "../../../../modules/wallet-payment/constants"
import type { AdminReviewOrderTransferType } from "../../../validators/order-transfer"

/**
 * POST /admin/order-transfers/:id — confirm the money arrived (captures the
 * order payment) or send it back to the customer with a note.
 */
async function handlePost(req: AuthenticatedMedusaRequest<AdminReviewOrderTransferType>,
  res: MedusaResponse) {
  const svc: OrderTransferModuleService = req.scope.resolve(ORDER_TRANSFER_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const transfer = await svc.retrieveOrderTransfer(req.params.id)
  const { action, admin_note } = req.validatedBody

  if (transfer.status === "confirmed" || transfer.status === "cancelled") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `This transfer is already ${transfer.status}`)
  }

  if (action === "reject") {
    if (!admin_note) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add a note telling the customer what is wrong")
    }
    const updated = await svc.updateOrderTransfers({
      id: transfer.id,
      status: "rejected",
      admin_note,
      reviewed_by: req.auth_context.actor_id,
      reviewed_at: new Date(),
    } as any)
    return res.json({ transfer: { ...updated, amount: Number(updated.amount) } })
  }

  // Confirm: capture every bank-transfer payment of the order group's cart.
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["id", "payment_collection.payments.id", "payment_collection.payments.provider_id", "payment_collection.payments.captured_at"],
    filters: { id: transfer.cart_id! },
  })
  const payments = ((carts[0] as any)?.payment_collection?.payments ?? []).filter(
    (p: any) => p.provider_id === BANK_TRANSFER_PROVIDER_ID && !p.captured_at
  )
  for (const p of payments) {
    await capturePaymentWorkflow(req.scope).run({
      input: { payment_id: p.id, captured_by: req.auth_context.actor_id },
    })
  }
  const updated = await svc.updateOrderTransfers({
    id: transfer.id,
    status: "confirmed",
    admin_note: admin_note ?? null,
    reviewed_by: req.auth_context.actor_id,
    reviewed_at: new Date(),
  } as any)
  res.json({ transfer: { ...updated, amount: Number(updated.amount) }, captured: payments.length })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: AuthenticatedMedusaRequest<AdminReviewOrderTransferType>,
  res: MedusaResponse) {
  return withLock(req.scope, `order-transfer:${req.params.id}`, () => handlePost(req, res))
}
