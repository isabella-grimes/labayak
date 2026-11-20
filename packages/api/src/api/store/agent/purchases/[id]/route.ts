import { withLock } from "../../../../../lib/security"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { labayakBankAccounts } from "../../../../../lib/bank"
import { notify } from "../../../../../lib/notify"
import { pkgService, purchaseView, requireAgency } from "../../../../../lib/packages"
import type { AgentPurchasePaymentType } from "../../../../validators/packages"

async function own(req: MedusaRequest) {
  const agency = await requireAgency(req)
  const svc = pkgService(req)
  const [p] = await svc.listPackagePurchases({ id: req.params.id, agency_customer_id: agency.id })
  if (!p) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Purchase not found")
  return { svc, p }
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { svc, p } = await own(req)
  const orders = await svc.listDepartmentOrders({ source_type: "purchase", source_id: p.id })
  res.json({
    purchase: purchaseView(p),
    bank_accounts: p.payment_method === "bank_transfer" ? labayakBankAccounts() : [],
    progress: orders.map((o) => ({ id: o.id, status: o.status, items: (o.items as unknown as any[]).map((i) => i.title) })),
  })
}

/**
 * POST /store/agent/purchases/:id
 *   bank_transfer  "I've sent the money", with the reference: the admin checks it
 *   cancel         cancel before paying
 */
async function handlePost(req: MedusaRequest<AgentPurchasePaymentType>, res: MedusaResponse) {
  const { svc, p } = await own(req)
  const body = req.validatedBody
  if (body.action === "cancel") {
    if (p.payment_status === "confirmed" || p.payment_status === "submitted") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This purchase has a payment on it. Contact Labayak to cancel.")
    }
    return res.json({ purchase: purchaseView(await svc.updatePackagePurchases({ id: p.id, status: "cancelled" } as any)) })
  }
  if (p.payment_method !== "bank_transfer" || !["unpaid", "rejected"].includes(p.payment_status) || p.status === "cancelled") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This purchase isn't waiting for a transfer")
  }
  const updated = await svc.updatePackagePurchases({
    id: p.id,
    payment_status: "submitted",
    bank_name: body.bank_name,
    payment_reference: body.reference,
    paid_at: new Date(),
    admin_note: null,
  } as any)
  notify.purchaseTransferSent(req.scope, updated as any)
  res.json({ purchase: purchaseView(updated) })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: MedusaRequest<AgentPurchasePaymentType>, res: MedusaResponse) {
  return withLock(req.scope, `package-purchase:${req.params.id}`, () => handlePost(req, res))
}
