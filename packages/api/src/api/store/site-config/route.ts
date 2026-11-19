import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getRequestMode } from "../../../lib/channels"
import { gatewayStatus, loadSettings } from "../../../lib/settings"
import { isLiteApiConfigured } from "../../../lib/liteapi/client"

/**
 * GET /store/site-config — what this site (from its publishable key) offers
 * right now, as set in Admin → Integrations.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const s = await loadSettings(req.scope)
  const mode = await getRequestMode(req as any)
  const ready = gatewayStatus()
  res.json({
    mode,
    // Methods switched on for this site that the server can actually run.
    payment_providers: s.payments[mode].filter((id) => ready[id]),
    hotels_enabled: s.hotels.enabled && isLiteApiConfigured(),
    flights_enabled: s.flights.enabled && isLiteApiConfigured(),
  })
}
