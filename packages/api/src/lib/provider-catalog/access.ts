import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { teamAccess } from "../departments"

/**
 * A team may list services of its own department's service types while the
 * team is active and not frozen. No licences or time-limited approvals.
 */
export async function assertProviderMayList(
  req: AuthenticatedMedusaRequest<any>,
  sellerId: string,
  serviceTypeId: string
) {
  const access = await teamAccess(req.scope, [sellerId])
  const block = access.block(sellerId, serviceTypeId)
  if (block === "account") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Your team account isn't active. Contact Labayak to continue.")
  }
  if (block === "frozen") {
    const reason = access.teams.get(sellerId)?.frozen_reason
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `Labayak has frozen your team's services${reason ? `: ${reason}.` : "."} Contact Labayak to continue.`
    )
  }
  if (block === "department") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This service type belongs to another department.")
  }
}
