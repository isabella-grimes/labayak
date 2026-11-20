import { withLock } from "../../../../lib/security"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { notify } from "../../../../lib/notify"
import { pkgService, rollUpSource } from "../../../../lib/packages"
import type { VendorUpdateDepartmentOrderType } from "../../../validators/packages"

/**
 * POST /vendor/department-orders/:id { status, note }
 *   in_progress  the department has started
 *   completed    the department's part is done
 * When every department has completed, the purchase or booking is completed.
 */
async function handlePost(req: AuthenticatedMedusaRequest<VendorUpdateDepartmentOrderType>, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const svc = pkgService(req)
  const [o] = await svc.listDepartmentOrders({ id: req.params.id, seller_id: sellerId })
  if (!o) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  const { status, note } = req.validatedBody
  const allowed: Record<string, string[]> = { in_progress: ["assigned"], completed: ["assigned", "in_progress"] }
  if (!allowed[status].includes(o.status)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, o.status === "cancelled" ? "This order was cancelled" : "This order can't move to that step now")
  }
  const updated = await svc.updateDepartmentOrders({
    id: o.id,
    status,
    department_note: note ?? o.department_note,
    ...(status === "in_progress" ? { started_at: new Date() } : { completed_at: new Date(), started_at: o.started_at ?? new Date() }),
  } as any)
  const next = await rollUpSource(req.scope, o.source_type, o.source_id)
  if (next) notify.sourceProgress(req.scope, o.source_type, o.source_id, next)
  res.json({ department_order: updated })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: AuthenticatedMedusaRequest<VendorUpdateDepartmentOrderType>, res: MedusaResponse) {
  return withLock(req.scope, `department-order:${req.params.id}`, () => handlePost(req, res))
}
