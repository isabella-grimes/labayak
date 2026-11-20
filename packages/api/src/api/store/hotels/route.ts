import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { searchHotels } from "../../../lib/liteapi/catalog"
import { isLiteApiSandbox } from "../../../lib/liteapi/client"
import type { StoreHotelSearchType } from "../../validators/hotels"
import { markupPercent } from "../../../lib/liteapi/pricing"
import { pricingMode } from "../../../lib/security"
import { signOffer } from "../../../lib/offers"

/**
 * GET /store/hotels?city=makkah&checkin=2026-12-10&checkout=2026-12-12&rooms=2,2
 * Live availability near the Haram, priced for the site asking (net + markup).
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const q = req.validatedQuery as unknown as StoreHotelSearchType
  // Trade prices only for an approved agency, whichever site key was sent.
  const mode = await pricingMode(req)
  const hotels = await searchHotels({
    city: q.city,
    checkin: q.checkin,
    checkout: q.checkout,
    occupancies: q.rooms.map((r) => (r.children.length ? { adults: r.adults, children: r.children } : { adults: r.adults })),
    language: q.lang,
    markup: markupPercent(mode),
  })
  const nights = Math.round((Date.parse(q.checkout) - Date.parse(q.checkin)) / 86_400_000)
  const rooms = q.rooms.map((r) => [r.adults, ...r.children].join("-")).join(",")
  // Agencies can add a hotel to a package at this signed price (whole stay, rooms as searched).
  const withOffers = hotels.map((h: any) =>
    mode === "b2b" && Number(h.from_price) > 0
      ? {
          ...h,
          offer_token: signOffer(
            {
              kind: "hotel",
              title: `${h.name} · ${nights} nights`.slice(0, 200),
              provider_name: String(h.name ?? "").slice(0, 120) || null,
              unit_cost: Number(h.from_price),
              details: { hotel_id: h.id, city: q.city, checkin: q.checkin, checkout: q.checkout, nights, rooms, searched_at: new Date().toISOString() },
            },
            req.auth_context.actor_id
          ),
        }
      : h
  )
  res.json({ hotels: withOffers, count: hotels.length, sandbox: isLiteApiSandbox() })
}
