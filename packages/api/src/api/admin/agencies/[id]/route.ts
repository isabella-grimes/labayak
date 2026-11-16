import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { syncAgencyGroup } from "../../../../lib/accounts/agency-group"
import type { AdminReviewAgencyType } from "../../../validators/agencies"

/**
 * POST /admin/agencies/:id { status: approved|rejected, note }
 * Approving lets the agency book on the agents site and puts it in the
 * "Agencies" customer group (used for agency pricing). Rejecting or
 * suspending takes it out again.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminReviewAgencyType>, res: MedusaResponse) {
  const customers = req.scope.resolve(Modules.CUSTOMER)
  const customer = await customers.retrieveCustomer(req.params.id, { select: ["id", "metadata"] })
  if ((customer.metadata as any)?.account_type !== "agency") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This customer is not an agency account")
  }
  const { status, note } = req.validatedBody
  await customers.updateCustomers(customer.id, {
    metadata: {
      ...(customer.metadata ?? {}),
      agency_status: status,
      agency_note: note ?? null,
      agency_reviewed_at: new Date().toISOString(),
    },
  })

  await syncAgencyGroup(req.scope, customer.id, status === "approved")
  res.json({ id: customer.id, agency_status: status })
}
