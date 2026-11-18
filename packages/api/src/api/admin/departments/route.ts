import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { approveSellerWorkflow, createSellerAccountWorkflow } from "@mercurjs/core/workflows"
import { MercurModules } from "@mercurjs/types"
import { listAgents } from "../../../lib/agents"
import { DEPARTMENT_TYPES, listDepartments } from "../../../lib/departments"
import { pkgService } from "../../../lib/packages"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../modules/provider-catalog"
import type { AdminCreateDepartmentType } from "../../validators/departments"

/**
 * GET /admin/departments — Labayak's departments (sellers in Mercur), with
 * their type, services, agents and work.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const [departments, listings, orders, done, agents] = await Promise.all([
    listDepartments(req.scope),
    catalog.listServiceListings({}, { select: ["id", "seller_id", "status", "is_active"], take: 10000 }),
    pkgService(req).listDepartmentOrders({ status: ["assigned", "in_progress"] }, { select: ["id", "seller_id", "status"], take: 10000 }),
    pkgService(req).listDepartmentOrders({ status: "completed" }, { select: ["id", "seller_id"], take: 50000 }),
    listAgents(req.scope),
  ])
  res.json({
    types: DEPARTMENT_TYPES,
    departments: departments.map((d) => ({
      ...d,
      services: listings.filter((l) => l.seller_id === d.id && l.status === "approved" && l.is_active).length,
      open_orders: orders.filter((o) => o.seller_id === d.id).length,
      completed_orders: done.filter((o) => o.seller_id === d.id).length,
      agents: agents.filter((a) => a.department_id === d.id).length,
    })),
  })
}

/**
 * POST /admin/departments { name, type, email, password, first_name, … }
 * Creates a department with its head's login to the department dashboard.
 * The head can invite more staff in Settings → Users.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateDepartmentType>, res: MedusaResponse) {
  const body = req.validatedBody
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
          description: `${body.name}: a Labayak department.`,
          metadata: { department_type: body.type, is_department: true, created_by: req.auth_context.actor_id },
        },
      } as any,
    })
    await approveSellerWorkflow(req.scope).run({ input: { seller_id: seller.id } })
    res.status(201).json({ department: { id: seller.id, name: body.name, type: body.type, email: body.email } })
  } catch (e) {
    await auth.deleteAuthIdentities([authIdentity.id]).catch(() => undefined)
    throw e
  }
}

export const sellerService = (req: AuthenticatedMedusaRequest): any => req.scope.resolve(MercurModules.SELLER)
