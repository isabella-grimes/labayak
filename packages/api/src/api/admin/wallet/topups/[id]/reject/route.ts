import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { rejectTopupWorkflow } from "../../../../../../workflows/wallet"
import type { AdminReviewTopupType } from "../../../../../validators/wallet"

/** Transfer not found or amount mismatch: close the request without crediting. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminReviewTopupType>,
  res: MedusaResponse
) {
  const { result } = await rejectTopupWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      reviewed_by: req.auth_context.actor_id,
      admin_note: req.validatedBody?.admin_note ?? null,
    },
  })
  res.json({ request: result })
}
