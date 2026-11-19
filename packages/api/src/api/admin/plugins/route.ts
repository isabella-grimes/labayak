import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { adminPluginsView } from "../../../lib/plugins"
import { CATEGORY_NAMES } from "../../../lib/plugins/registry"

/** GET /admin/plugins — every plugin with its settings. Secrets only as "set" plus a masked preview. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ plugins: await adminPluginsView(req.scope), categories: CATEGORY_NAMES })
}
