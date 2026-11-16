import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import type { AdminSetAgencyPasswordType } from "../../../../validators/agencies"

/** POST /admin/agencies/:id/password { password }: set a new login password for an agency. */
export async function POST(req: AuthenticatedMedusaRequest<AdminSetAgencyPasswordType>, res: MedusaResponse) {
  const customer = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(req.params.id, { select: ["id", "email", "metadata"] })
  if ((customer.metadata as any)?.account_type !== "agency") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This customer is not an agency account")
  }
  const auth = req.scope.resolve(Modules.AUTH)
  const { success, error } = await auth.updateProvider("emailpass", { entity_id: customer.email, password: req.validatedBody.password })
  if (!success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, error || "Could not change the password")
  }
  res.json({ id: customer.id, updated: true })
}
