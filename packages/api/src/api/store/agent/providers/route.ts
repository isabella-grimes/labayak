import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { requireAgency } from "../../../../lib/packages"

/** GET /store/agent/providers — approved providers an agency can send a package to. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  await requireAgency(req)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "seller", fields: ["id", "name"], filters: { status: "open" } as any })
  res.json({ providers: data.map((s: any) => ({ id: s.id, name: s.name })).sort((a: any, b: any) => a.name.localeCompare(b.name)) })
}
