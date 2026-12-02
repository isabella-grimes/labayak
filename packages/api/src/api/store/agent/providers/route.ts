import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listDepartmentRecords, listTeams } from "../../../../lib/departments"
import { requireAgency } from "../../../../lib/packages"

/** GET /store/agent/providers — Labayak's active teams with their department (for messages and packages). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  await requireAgency(req)
  const [teams, departments] = await Promise.all([listTeams(req.scope), listDepartmentRecords(req.scope, { activeOnly: true })])
  const dept = new Map(departments.map((d) => [d.handle, d]))
  const rank = (h: string | null) => (h && dept.has(h) ? dept.get(h)!.rank : 9999)
  res.json({
    providers: teams
      .filter((t) => t.status === "open" && !t.frozen && t.department && dept.has(t.department))
      .sort((a, b) => rank(a.department) - rank(b.department) || a.name.localeCompare(b.name))
      .map(({ id, name, department }) => ({
        id,
        name,
        type: department,
        department: dept.get(department!)!.name,
        department_ar: dept.get(department!)!.name_ar,
      })),
  })
}
