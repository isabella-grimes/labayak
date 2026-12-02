import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { approveSellerWorkflow, createSellerAccountWorkflow } from "@mercurjs/core/workflows"
import { MercurModules } from "@mercurjs/types"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"
import type { AdminCreateTeamType } from "../../validators/departments"

export const sellerService = (req: AuthenticatedMedusaRequest<any>): any => req.scope.resolve(MercurModules.SELLER)

/** The department with this handle, if it exists and isn't hidden. */
export async function activeDepartment(req: AuthenticatedMedusaRequest<any>, handle: string) {
  const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const [dept] = await catalog.listDepartments({ handle })
  if (!dept) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose one of the departments")
  if (!dept.is_active) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${dept.name} is hidden. Show it again before adding teams to it.`)
  return dept
}

/**
 * POST /admin/teams { name, department, email, password, first_name, … }
 * Creates a team in a department, with its head's login to the Team panel.
 * The team can sell its department's services straight away: no licences
 * or time-limited approvals. The head can invite staff in Settings → Users.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateTeamType>, res: MedusaResponse) {
  const body = req.validatedBody
  const dept = await activeDepartment(req, body.department)
  const auth = req.scope.resolve(Modules.AUTH)
  const taken = await auth.listProviderIdentities({ provider: "emailpass", entity_id: body.email })
  if (taken.length) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "An account with this email already exists")
  const { success, authIdentity, error } = await auth.register("emailpass", { body: { email: body.email, password: body.password } } as any)
  if (!success || !authIdentity) throw new MedusaError(MedusaError.Types.INVALID_DATA, error || "Could not create the login")
  try {
    const { result: seller } = await createSellerAccountWorkflow(req.scope).run({
      input: {
        auth_identity_id: authIdentity.id,
        member_email: body.email,
        first_name: body.first_name,
        last_name: body.last_name ?? "",
        seller: {
          name: body.name,
          email: body.email,
          phone: body.phone ?? undefined,
          currency_code: "sar",
          description: `${body.name}: a Labayak team in ${dept.name}.`,
          metadata: { department_type: dept.handle, is_department: true, created_by: req.auth_context.actor_id },
        },
      } as any,
    })
    await approveSellerWorkflow(req.scope).run({ input: { seller_id: seller.id } })
    res.status(201).json({ team: { id: seller.id, name: body.name, department: dept.handle, email: body.email } })
  } catch (e) {
    await auth.deleteAuthIdentities([authIdentity.id]).catch(() => undefined)
    throw e
  }
}
