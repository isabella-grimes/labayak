import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { adminView, loadSettings, saveSettings } from "../../../lib/settings"
import type { AdminUpdateIntegrationsType } from "../../validators/integrations"

/** GET /admin/integrations — hotel/flight search and payment settings (API key masked). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await loadSettings(req.scope, true)
  res.json({ integrations: adminView() })
}

/** POST /admin/integrations — change some settings; anything left out stays as it is. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateIntegrationsType>, res: MedusaResponse) {
  const current = await loadSettings(req.scope, true)
  const body = req.validatedBody
  const hotels = { ...current.hotels, ...(body.hotels ?? {}) }
  if (body.hotels && body.hotels.api_key === undefined) {
    hotels.api_key = current.hotels.api_key
  }
  await saveSettings(
    req.scope,
    {
      hotels,
      flights: { ...current.flights, ...(body.flights ?? {}) },
      payments: { ...current.payments, ...(body.payments ?? {}) },
      email: { ...current.email, ...(body.email ?? {}) },
    },
    req.auth_context.actor_id
  )
  res.json({ integrations: adminView() })
}
