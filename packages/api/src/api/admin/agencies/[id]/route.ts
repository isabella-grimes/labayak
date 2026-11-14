import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { linkCustomersToCustomerGroupWorkflow } from "@medusajs/medusa/core-flows"
import { AGENCY_GROUP_NAME } from "../../../../lib/channels"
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

  const [group] = await customers.listCustomerGroups({ name: AGENCY_GROUP_NAME })
  if (group) {
    const inGroup = (await customers.listCustomerGroupCustomers({ customer_id: customer.id, customer_group_id: group.id })).length > 0
    if (status === "approved" && !inGroup) {
      await linkCustomersToCustomerGroupWorkflow(req.scope).run({ input: { id: group.id, add: [customer.id] } })
    } else if (status !== "approved" && inGroup) {
      await linkCustomersToCustomerGroupWorkflow(req.scope).run({ input: { id: group.id, remove: [customer.id] } })
    }
  }
  res.json({ id: customer.id, agency_status: status })
}
