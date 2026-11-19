import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { adminPluginsView, savePlugin } from "../../../../lib/plugins"
import type { AdminSavePluginType } from "../../../validators/plugins"

/**
 * POST /admin/plugins/:id { enabled?, config?, secrets? }
 * Secrets are write-only: send a new value to replace one, null to remove it.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminSavePluginType>, res: MedusaResponse) {
  await savePlugin(req.scope, req.params.id, req.validatedBody, req.auth_context.actor_id)
  const plugin = (await adminPluginsView(req.scope)).find((p) => p.id === req.params.id)
  res.json({ plugin })
}
