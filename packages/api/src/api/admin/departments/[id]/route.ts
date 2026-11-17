import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import type { AdminUpdateDepartmentType } from "../../../validators/departments"
import { sellerService } from "../route"

/** POST /admin/departments/:id { name?, type? } — rename a department or change its type. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateDepartmentType>, res: MedusaResponse) {
  const svc = sellerService(req)
  const [seller] = await svc.listSellers({ id: req.params.id })
  if (!seller) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Department not found")
  const { name, type } = req.validatedBody
  const [updated] = await svc.updateSellers([
    {
      id: seller.id,
      ...(name ? { name } : {}),
      metadata: { ...(seller.metadata ?? {}), is_department: true, ...(type ? { department_type: type } : {}) },
    },
  ])
  res.json({ department: { id: updated.id, name: updated.name, type: updated.metadata?.department_type ?? null } })
}
