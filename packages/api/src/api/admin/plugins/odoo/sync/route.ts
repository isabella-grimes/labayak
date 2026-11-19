import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { syncToAccounting } from "../../../../../lib/plugins/accounting"
import type { AdminSyncAccountingType } from "../../../../validators/plugins"

/** POST /admin/plugins/odoo/sync { kind, id } — send (or retry) one paid booking or purchase to Odoo. */
export async function POST(req: AuthenticatedMedusaRequest<AdminSyncAccountingType>, res: MedusaResponse) {
  const result = await syncToAccounting(req.scope, req.validatedBody.kind, req.validatedBody.id, { force: true })
  res.json({ result })
}
