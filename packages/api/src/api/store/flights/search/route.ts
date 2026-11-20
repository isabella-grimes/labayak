import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { liteApi } from "../../../../lib/liteapi/client"
import { requireAgency } from "../../../../lib/packages"
import { signOffer } from "../../../../lib/offers"
import { settings } from "../../../../lib/settings"
import type { StoreFlightSearchType } from "../../../validators/packages"

/**
 * POST /store/flights/search — live flight prices for agencies planning a
 * package (LiteAPI). Prices are a reference: flights are booked after the
 * customer pays for the package.
 */
export async function POST(req: MedusaRequest<StoreFlightSearchType>, res: MedusaResponse) {
  const agency = await requireAgency(req)
  if (!settings().flights.enabled) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Flight search is switched off at the moment.")
  }
  const q = req.validatedBody
  const legs = [{ origin: q.origin, destination: q.destination, date: q.depart }]
  if (q.return) legs.push({ origin: q.destination, destination: q.origin, date: q.return })
  const r = await liteApi.searchFlights({ legs, adults: q.adults, children: q.children, infants: q.infants })
  const journeys = (r.data?.[0]?.journeys ?? []) as any[]

  const flights = journeys
    .map((j) => {
      const price = j.cheapestOffer?.pricing?.display
      return {
        id: j.journeyKey as string,
        total: Number(price?.total ?? 0),
        per_adult: Number(price?.perPassenger?.adult?.total ?? 0),
        per_child: price?.perPassenger?.child?.total != null ? Number(price.perPassenger.child.total) : null,
        per_infant: price?.perPassenger?.infant?.total != null ? Number(price.perPassenger.infant.total) : null,
        currency: (price?.currency ?? "SAR") as string,
        duration_minutes: j.totalDuration?.minutes ?? null,
        refundable: Boolean(j.cheapestOffer?.terms?.refundable),
        checked_bag: Boolean(j.cheapestOffer?.baggage?.hasCheckedBag),
        fare: j.cheapestOffer?.fare?.family ?? null,
        segments: (j.segments ?? []).map((s: any) => ({
          direction: s.direction,
          from: s.originCode,
          from_name: s.originName,
          to: s.destinationCode,
          to_name: s.destinationName,
          departs: s.departureTime,
          arrives: s.arrivalTime,
          airline: s.carrier?.marketingName ?? null,
          airline_code: s.carrier?.marketingCode ?? null,
          airline_logo: s.carrier?.marketingLogo ?? null,
          flight_number: `${s.carrier?.marketingCode ?? ""}${s.flight?.marketingNumber ?? ""}`,
          stops: s.stopCount ?? 0,
          minutes: s.duration?.minutes ?? null,
        })),
      }
    })
    .filter((f) => f.total > 0 && f.per_adult > 0 && f.segments.length > 0)
    .sort((a, b) => a.total - b.total)
    .slice(0, 40)
    .map((f) => {
      // The price the agent can add to a package, signed: the server takes it
      // from this token, never from the browser.
      const first = f.segments[0]
      const lastOut = [...f.segments].reverse().find((s: any) => s.direction === "OUTBOUND") ?? first
      const inbound = f.segments.find((s: any) => s.direction === "INBOUND")
      const airlines = [...new Set(f.segments.map((s: any) => s.airline).filter(Boolean))].join(" + ")
      const route = `${first.from} → ${lastOut.to}${inbound ? ` → ${first.from}` : ""}`
      const offer_token = signOffer(
        {
          kind: "flight",
          title: `${route} · ${airlines}`.slice(0, 200),
          provider_name: airlines.slice(0, 120) || null,
          unit_cost: f.per_adult,
          details: {
            route,
            depart: first.departs ?? null,
            return: inbound?.departs ?? null,
            flights: f.segments.map((s: any) => s.flight_number).join(", ").slice(0, 300),
            fare: f.fare,
            refundable: f.refundable,
            searched_at: new Date().toISOString(),
          },
        },
        agency.id
      )
      return { ...f, offer_token }
    })

  res.json({ flights, count: journeys.length, adults: q.adults, children: q.children, infants: q.infants })
}
