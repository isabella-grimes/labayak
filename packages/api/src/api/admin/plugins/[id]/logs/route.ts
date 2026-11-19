import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PLATFORM_SETTING_MODULE, PlatformSettingModuleService } from "../../../../../modules/platform-setting"

/** GET /admin/plugins/:id/logs — the plugin's latest activity. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: PlatformSettingModuleService = req.scope.resolve(PLATFORM_SETTING_MODULE)
  const logs = await svc.listPluginLogs({ plugin_id: req.params.id }, { order: { created_at: "DESC" }, take: Math.min(200, Number(req.query.limit) || 50) })
  res.json({ logs })
}
