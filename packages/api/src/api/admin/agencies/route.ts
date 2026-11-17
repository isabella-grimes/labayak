import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows"
import { syncAgencyGroup } from "../../../lib/accounts/agency-group"
import { notify } from "../../../lib/notify"
import type { AdminCreateAgencyType } from "../../validators/agencies"

/**
 * GET /admin/agencies?status=pending|approved|rejected
 * Agency accounts (registered on the agents site). Agency count is small, so
 * this filters in memory; move to a metadata index if it grows large.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customers = await req.scope.resolve(Modules.CUSTOMER).listCustomers(
    { has_account: true },
    { select: ["id", "email", "first_name", "last_name", "company_name", "phone", "metadata", "created_at"], order: { created_at: "DESC" }, take: 5000 }
  )
  const status = req.query.status as string | undefined
  const agencies = customers
    .filter((c) => (c.metadata as any)?.account_type === "agency")
    .filter((c) => !status || (c.metadata as any)?.agency_status === status)
    .map((c) => ({
      id: c.id,
      email: c.email,
      first_name: c.first_name,
      last_name: c.last_name,
      company_name: c.company_name,
      phone: c.phone,
      created_at: c.created_at,
      agency_status: (c.metadata as any)?.agency_status ?? "pending",
      agency_note: (c.metadata as any)?.agency_note ?? null,
    }))
  res.json({ agencies, count: agencies.length })
}

/**
 * POST /admin/agencies: create an agency login (email + password). Agencies
 * can't sign up on the agents site; this is the only way in. The account is
 * approved straight away.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateAgencyType>, res: MedusaResponse) {
  const { email, password, company_name, first_name, last_name, phone } = req.validatedBody
  const auth = req.scope.resolve(Modules.AUTH)
  const taken = await auth.listProviderIdentities({ provider: "emailpass", entity_id: email })
  if (taken.length) {
    throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "An account with this email already exists")
  }
  const { success, authIdentity, error } = await auth.register("emailpass", { body: { email, password } } as any)
  if (!success || !authIdentity) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, error || "Could not create the login")
  }
  try {
    const { result: customer } = await createCustomerAccountWorkflow(req.scope).run({
      input: {
        authIdentityId: authIdentity.id,
        customerData: {
          email,
          company_name,
          first_name,
          last_name: last_name ?? undefined,
          phone: phone ?? undefined,
          metadata: {
            account_type: "agency",
            agency_status: "approved",
            agency_created_by: req.auth_context.actor_id,
            agency_reviewed_at: new Date().toISOString(),
          },
        },
      },
    })
    await syncAgencyGroup(req.scope, customer.id, true)
    notify.agencyCreated(req.scope, { email, company_name })
    res.status(201).json({ agency: { id: customer.id, email, company_name, agency_status: "approved" } })
  } catch (e) {
    // Don't leave a login behind without its account.
    await auth.deleteAuthIdentities([authIdentity.id]).catch(() => undefined)
    throw e
  }
}
