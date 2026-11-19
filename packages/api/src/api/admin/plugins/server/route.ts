import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { serverPlugins } from "../../../../lib/plugins/server"

/** GET /admin/plugins/server — Medusa modules and Mercur blocks, and whether each is active. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ plugins: serverPlugins(req.scope) })
}
