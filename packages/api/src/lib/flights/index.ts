import { liteApi } from "../liteapi/client"
import { signOffer } from "../offers"

/**
 * Round-trip flight search for agencies (LiteAPI), shaped for the package
 * portal: every flight with its legs and stops, and every fare option on it
 * (Basic, Value, ...) with baggage and refund terms. Each fare carries its
 * own signed offer token: the server takes the price from that token when
 * the agent adds it to a package, never from the browser.
 */

export type FlightQuery = {
  origin: string
  destination: string
  depart: string
  return: string
  adults: number
  children: number
  infants: number
}

type Bag = { pieces: number | null; kg: number | null } | null

export type FlightFare = {
  id: string
  family: string | null
  total: number
  per_adult: number
  per_child: number | null
  per_infant: number | null
  currency: string
  refundable: boolean
  changeable: boolean
  cabin_bag: Bag
  checked_bag: Bag
  seats_left: number | null
  offer_token: string
}

export type FlightLeg = {
  direction: "OUTBOUND" | "INBOUND"
  from: string
  to: string
  departs: string
  arrives: string
  minutes: number | null
  stops: number
  via: string[]
  day_change: number
  segments: {
    from: string
    from_name: string | null
    to: string
    to_name: string | null
    departs: string
    arrives: string
    minutes: number | null
    airline: string | null
    airline_code: string | null
    airline_logo: string | null
    flight_number: string
  }[]
}

export type FlightResult = {
  id: string
  airlines: { code: string; name: string; logo: string | null }[]
  duration_minutes: number | null
  legs: FlightLeg[]
  fares: FlightFare[]
}

const MAX_FLIGHTS = 150
const MAX_FARES = 4

const n = (v: unknown) => (v == null || v === "" ? null : Number(v))

function bag(included: any[] | undefined, type: "cabin" | "checked", has: boolean | undefined): Bag {
  const b = (included ?? []).find((x) => String(x?.bagType ?? "").toLowerCase().startsWith(type))
  if (b) return { pieces: n(b.pieces), kg: n(b.weightKg) }
  return has ? { pieces: null, kg: null } : null
}

function fareOf(o: any, flightId: string, i: number) {
  const p = o?.pricing?.display ?? {}
  const pp = p.perPassenger ?? {}
  return {
    id: `${flightId}-${i}`,
    family: (o?.fare?.family as string | undefined) ?? null,
    total: Number(p.total ?? 0),
    per_adult: Number(pp.adult?.total ?? 0),
    per_child: n(pp.child?.total),
    per_infant: n(pp.infant?.total),
    currency: (p.currency as string | undefined) ?? "SAR",
    refundable: Boolean(o?.terms?.refundable),
    changeable: Boolean(o?.terms?.changeable),
    cabin_bag: bag(o?.baggage?.included, "cabin", o?.baggage?.hasCarryOnBag),
    checked_bag: bag(o?.baggage?.included, "checked", o?.baggage?.hasCheckedBag),
    seats_left: n(o?.fare?.seatsRemaining),
  }
}

function legsOf(j: any): FlightLeg[] {
  const segs = (j.segments ?? []) as any[]
  return (["OUTBOUND", "INBOUND"] as const)
    .map((direction) => {
      const s = segs.filter((x) => x.direction === direction)
      if (!s.length) return null
      const meta = (j.legDurations ?? []).find((d: any) => d.direction === direction)
      return {
        direction,
        from: s[0].originCode,
        to: s[s.length - 1].destinationCode,
        departs: s[0].departureTime,
        arrives: s[s.length - 1].arrivalTime,
        minutes: meta?.duration?.minutes ?? null,
        stops: s.length - 1 + s.reduce((a, x) => a + (x.stopCount ?? 0), 0),
        via: s.slice(1).map((x) => x.originCode as string),
        day_change: Number(meta?.dayChange ?? 0),
        segments: s.map((x) => ({
          from: x.originCode,
          from_name: x.originName ?? null,
          to: x.destinationCode,
          to_name: x.destinationName ?? null,
          departs: x.departureTime,
          arrives: x.arrivalTime,
          minutes: x.duration?.minutes ?? null,
          airline: x.carrier?.marketingName ?? null,
          airline_code: x.carrier?.marketingCode ?? null,
          airline_logo: x.carrier?.marketingLogo ?? null,
          flight_number: `${x.carrier?.marketingCode ?? ""}${x.flight?.marketingNumber ?? ""}`,
        })),
      } satisfies FlightLeg
    })
    .filter((l): l is FlightLeg => l !== null)
}

/** One live search, mapped and signed for this agency. */
export async function searchRoundTrip(q: FlightQuery, agencyId: string) {
  const r = await liteApi.searchFlights({
    legs: [
      { origin: q.origin, destination: q.destination, date: q.depart },
      { origin: q.destination, destination: q.origin, date: q.return },
    ],
    adults: q.adults,
    children: q.children,
    infants: q.infants,
  })
  const journeys = (r.data?.[0]?.journeys ?? []) as any[]
  const searchedAt = new Date().toISOString()

  const flights: FlightResult[] = []
  for (const j of journeys) {
    const legs = legsOf(j)
    if (legs.length !== 2) continue // round trips only
    const id = String(j.journeyKey)
    const raw = ((j.offers?.length ? j.offers : [j.cheapestOffer]) as any[]).filter(Boolean)
    // Cheapest first, one per fare family.
    const seen = new Set<string>()
    const fares = raw
      .map((o, i) => fareOf(o, id, i))
      .filter((f) => f.total > 0 && f.per_adult > 0)
      .sort((a, b) => a.total - b.total)
      .filter((f) => {
        const k = f.family ?? f.id
        if (seen.has(k)) return false
        seen.add(k)
        return true
      })
      .slice(0, MAX_FARES)
    if (!fares.length) continue
    const airlines = new Map<string, { code: string; name: string; logo: string | null }>()
    for (const l of legs) for (const s of l.segments) {
      if (s.airline_code && !airlines.has(s.airline_code)) airlines.set(s.airline_code, { code: s.airline_code, name: s.airline ?? s.airline_code, logo: s.airline_logo })
    }
    flights.push({ id, airlines: [...airlines.values()], duration_minutes: j.totalDuration?.minutes ?? null, legs, fares: fares as FlightFare[] })
  }
  flights.sort((a, b) => a.fares[0].total - b.fares[0].total)
  const shown = flights.slice(0, MAX_FLIGHTS)

  for (const f of shown) {
    const [out, back] = f.legs
    const names = f.airlines.map((a) => a.name).join(" + ")
    const route = `${out.from} → ${out.to} → ${back.to}`
    for (const fare of f.fares) {
      fare.offer_token = signOffer(
        {
          kind: "flight",
          title: `${route} · ${names}${fare.family ? ` · ${fare.family}` : ""}`.slice(0, 200),
          provider_name: names.slice(0, 120) || null,
          unit_cost: fare.per_adult,
          details: {
            route,
            depart: out.departs,
            return: back.departs,
            flights: f.legs.flatMap((l) => l.segments.map((s) => s.flight_number)).join(", ").slice(0, 300),
            fare: fare.family,
            refundable: fare.refundable,
            checked_bag: fare.checked_bag ? `${fare.checked_bag.pieces ?? ""}${fare.checked_bag.kg ? ` ${fare.checked_bag.kg}kg` : ""}`.trim() || "yes" : "no",
            searched_at: searchedAt,
          },
        },
        agencyId
      )
    }
  }
  return { flights: shown, count: flights.length }
}

const DAY = 86_400_000
export const shiftDate = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
export const nightsBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY)

/** Lowest adult fare for one pair of dates (no tokens: only for the price strip). */
export async function lowestFare(q: FlightQuery): Promise<{ per_adult: number; currency: string } | null> {
  const r = await liteApi.searchFlights({
    legs: [
      { origin: q.origin, destination: q.destination, date: q.depart },
      { origin: q.destination, destination: q.origin, date: q.return },
    ],
    adults: q.adults,
    children: q.children,
    infants: q.infants,
  })
  let best: { per_adult: number; currency: string } | null = null
  for (const j of (r.data?.[0]?.journeys ?? []) as any[]) {
    const p = j.cheapestOffer?.pricing?.display
    const v = Number(p?.perPassenger?.adult?.total ?? 0)
    if (v > 0 && (!best || v < best.per_adult)) best = { per_adult: v, currency: p?.currency ?? "SAR" }
  }
  return best
}
