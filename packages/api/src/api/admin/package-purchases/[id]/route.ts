import { withLock } from "../../../../lib/security"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { notify } from "../../../../lib/notify"
import { pkgService, purchaseView } from "../../../../lib/packages"
import { applyWalletTransaction } from "../../../../workflows/wallet/utils/apply-transaction"
import type { AdminReviewPurchaseType } from "../../../validators/packages"

/**
 * POST /admin/package-purchases/:id { action, note }
 *   confirm_payment  the agency's bank transfer arrived: ready to assign
 *   reject_payment   send it back to the agency with a note
 *   cancel           cancel it; a wallet payment goes back to the wallet, and
 *                    the departments' unfinished work is cancelled
 */
async function handlePost(req: AuthenticatedMedusaRequest<AdminReviewPurchaseType>, res: MedusaResponse) {
  const svc = pkgService(req)
  const p = await svc.retrievePackagePurchase(req.params.id)
  const { action, note } = req.validatedBody
  const admin = req.auth_context.actor_id
  if (p.status === "cancelled") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This purchase is cancelled")

  let updated: any
  if (action === "confirm_payment") {
    if (p.payment_status !== "submitted") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is no transfer waiting to be confirmed")
    updated = await svc.updatePackagePurchases({ id: p.id, payment_status: "confirmed", status: "paid", admin_note: note ?? null, confirmed_by: admin, confirmed_at: new Date() } as any)
    notify.purchasePaid(req.scope, updated)
  } else if (action === "reject_payment") {
    if (p.payment_status !== "submitted") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is no transfer waiting to be checked")
    if (!note) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add a note telling the agency what is wrong")
    updated = await svc.updatePackagePurchases({ id: p.id, payment_status: "rejected", admin_note: note } as any)
    notify.purchaseRejected(req.scope, updated)
  } else {
    if (p.status === "completed") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A completed purchase can't be cancelled")
    if (p.payment_method === "wallet" && p.payment_status === "confirmed") {
      await applyWalletTransaction(req.scope as any, {
        customer_id: p.agency_customer_id,
        type: "credit",
        reason: "refund",
        amount: Number(p.cost_total),
        currency_code: p.currency_code,
        reference: p.id,
        note: "Package purchase cancelled",
        created_by: admin,
      })
    }
    const orders = await svc.listDepartmentOrders({ source_type: "purchase", source_id: p.id })
    const open = orders.filter((o) => o.status !== "completed" && o.status !== "cancelled")
    if (open.length) await svc.updateDepartmentOrders(open.map((o) => ({ id: o.id, status: "cancelled", admin_note: note ?? "Purchase cancelled" })) as any)
    updated = await svc.updatePackagePurchases({ id: p.id, status: "cancelled", admin_note: note ?? p.admin_note } as any)
    notify.purchaseCancelled(req.scope, updated)
    for (const o of open) notify.departmentOrderCancelled(req.scope, o as any)
  }
  res.json({ purchase: purchaseView(updated) })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: AuthenticatedMedusaRequest<AdminReviewPurchaseType>, res: MedusaResponse) {
  return withLock(req.scope, `package-purchase:${req.params.id}`, () => handlePost(req, res))
}
