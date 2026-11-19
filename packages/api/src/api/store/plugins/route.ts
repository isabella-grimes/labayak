import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getRequestMode } from "../../../lib/channels"
import { publicPlugins } from "../../../lib/plugins"

/**
 * GET /store/plugins — what the storefront needs from switched-on plugins:
 * analytics IDs, the chat widget and Moyasar's publishable key. No secrets.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const mode = await getRequestMode(req as any)
  res.setHeader("Cache-Control", "public, max-age=60")
  res.json({ site: mode, plugins: await publicPlugins(req.scope, mode) })
}
