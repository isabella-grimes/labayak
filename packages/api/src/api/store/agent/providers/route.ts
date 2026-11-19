import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listDepartments } from "../../../../lib/departments"
import { requireAgency } from "../../../../lib/packages"

/** GET /store/agent/providers — Labayak's active departments (for messages). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  await requireAgency(req)
  const departments = (await listDepartments(req.scope)).filter((d) => d.status === "open")
  res.json({ providers: departments.map(({ id, name, type }) => ({ id, name, type })).sort((a, b) => a.name.localeCompare(b.name)) })
}
