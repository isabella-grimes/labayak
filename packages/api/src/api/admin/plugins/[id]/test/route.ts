import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { runPluginTest } from "../../../../../lib/plugins/tests"
import type { AdminTestPluginType } from "../../../../validators/plugins"

/** POST /admin/plugins/:id/test { phone? } — check the keys or send a test message. */
export async function POST(req: AuthenticatedMedusaRequest<AdminTestPluginType>, res: MedusaResponse) {
  res.json(await runPluginTest(req.scope, req.params.id, req.validatedBody))
}
