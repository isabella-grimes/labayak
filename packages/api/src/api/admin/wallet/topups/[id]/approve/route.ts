import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { approveTopupWorkflow } from "../../../../../../workflows/wallet"
import type { AdminReviewTopupType } from "../../../../../validators/wallet"

/** Bank transfer confirmed: credit the agency's wallet. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminReviewTopupType>,
  res: MedusaResponse
) {
  const { result } = await approveTopupWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      reviewed_by: req.auth_context.actor_id,
      admin_note: req.validatedBody?.admin_note ?? null,
    },
  })
  res.json(result)
}
