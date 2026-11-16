import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { activeProviderIds, requireAgency } from "../../../../lib/packages"

/** GET /store/agent/providers — approved providers with at least one live service
 * type; an agency can send a package to any of them. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  await requireAgency(req)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const active = await activeProviderIds(req)
  const { data } = await query.graph({ entity: "seller", fields: ["id", "name"], filters: { status: "open" } as any })
  res.json({ providers: data.filter((s: any) => active.has(s.id)).map((s: any) => ({ id: s.id, name: s.name })).sort((a: any, b: any) => a.name.localeCompare(b.name)) })
}
