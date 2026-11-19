import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { liteApi } from "../../../../lib/liteapi/client"
import { loadSettings } from "../../../../lib/settings"

/** POST /admin/integrations/test-hotels — checks the LiteAPI key with one small request. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await loadSettings(req.scope, true)
  try {
    const r = await liteApi.listHotels({ latitude: 21.4225, longitude: 39.8262, radius: 2000, limit: 1 })
    res.json({ ok: true, message: `Connected. LiteAPI lists ${r.total ?? r.data?.length ?? 0} hotels near the Haram in Makkah.` })
  } catch (e) {
    res.json({ ok: false, message: (e as Error).message || "LiteAPI did not accept the request" })
  }
}
