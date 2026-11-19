import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { linkCustomersToCustomerGroupWorkflow } from "@medusajs/medusa/core-flows"
import { AGENCY_GROUP_NAME } from "../channels"

/** Approved agencies sit in the "Agencies" customer group (agency pricing). */
export async function syncAgencyGroup(scope: MedusaContainer, customerId: string, approved: boolean) {
  const customers = scope.resolve(Modules.CUSTOMER)
  const [group] = await customers.listCustomerGroups({ name: AGENCY_GROUP_NAME })
  if (!group) return
  const inGroup = (await customers.listCustomerGroupCustomers({ customer_id: customerId, customer_group_id: group.id })).length > 0
  if (approved && !inGroup) {
    await linkCustomersToCustomerGroupWorkflow(scope).run({ input: { id: group.id, add: [customerId] } })
  } else if (!approved && inGroup) {
    await linkCustomersToCustomerGroupWorkflow(scope).run({ input: { id: group.id, remove: [customerId] } })
  }
}
