import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { listTeams } from "../../../../lib/departments"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../../../modules/provider-catalog"
import type { AdminUpdateDepartmentType } from "../../../validators/departments"

const catalogOf = (req: AuthenticatedMedusaRequest<any>): ProviderCatalogModuleService => req.scope.resolve(PROVIDER_CATALOG_MODULE)

/** POST /admin/departments/:id { name?, name_ar?, is_active?, rank? } — rename, hide or reorder a department. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateDepartmentType>, res: MedusaResponse) {
  const catalog = catalogOf(req)
  const [dept] = await catalog.listDepartments({ id: req.params.id })
  if (!dept) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Department not found")
  const body = req.validatedBody
  if (body.name && body.name.toLowerCase() !== dept.name.toLowerCase()) {
    const clash = await catalog.listDepartments({ name: body.name })
    if (clash.some((d) => d.id !== dept.id)) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "A department with this name already exists")
  }
  const department = await catalog.updateDepartments({
    id: dept.id,
    ...(body.name ? { name: body.name } : {}),
    ...(body.name_ar !== undefined ? { name_ar: body.name_ar || null } : {}),
    ...(body.is_active !== undefined ? { is_active: body.is_active } : {}),
    ...(body.rank !== undefined ? { rank: body.rank } : {}),
  })
  res.json({ department })
}

/** DELETE /admin/departments/:id — only an empty department (no teams, no service types). */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const catalog = catalogOf(req)
  const [dept] = await catalog.listDepartments({ id: req.params.id })
  if (!dept) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Department not found")
  const [teams, types] = await Promise.all([
    listTeams(req.scope),
    catalog.listServiceTypes({ department: dept.handle } as any, { select: ["id"] }),
  ])
  const reasons: string[] = []
  const n = teams.filter((t) => t.department === dept.handle).length
  if (n) reasons.push(`it has ${n} team(s); move or delete them first`)
  if (types.length) reasons.push(`${types.length} service type(s) belong to it; move them to another department under Services → Service types`)
  if (reasons.length) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${dept.name} can't be deleted yet: ${reasons.join("; ")}. You can hide it instead.`)
  await catalog.softDeleteDepartments([dept.id])
  res.json({ id: dept.id, object: "department", deleted: true })
}
