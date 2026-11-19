import { liteApi, type LiteHotel, type LiteOffer } from "./client"
import { resolveHotelCity } from "../places"
import { CITIES, type CityKey, distanceMeters, mapCancellation, markupPercent, sellPrice } from "./pricing"

/** Small TTL cache for static content (hotel lists and details change rarely). */
const cache = new Map<string, { at: number; value: unknown }>()
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttlMs) {
    return hit.value as T
  }
  const value = await load()
  cache.set(key, { at: Date.now(), value })
  if (cache.size > 500) {
    cache.delete(cache.keys().next().value as string)
  }
  return value
}

const SIX_HOURS = 6 * 60 * 60 * 1000

export type Occupancy = { adults: number; children?: number[] }

export type SearchParams = {
  /** makkah, madinah, or an airport / city code such as JED or DAC. */
  city: string
  checkin: string
  checkout: string
  occupancies: Occupancy[]
  language?: "ar" | "en"
  limit?: number
  /** Markup to apply (depends on the site). */
  markup?: number
}

/** The middle of a city's hotels: a fair stand-in for its centre. */
function centreOf(points: { latitude: number; longitude: number }[]) {
  const mid = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)]
  return { latitude: mid(points.map((p) => p.latitude)), longitude: mid(points.map((p) => p.longitude)) }
}

/**
 * Hotels for a search, closest first: to the Haram in Makkah and Madinah,
 * to the city centre anywhere else.
 */
async function cityHotels(city: string, language: string) {
  const place = resolveHotelCity(city)
  if (!place) return { hotels: [], distance_to: "centre" as const }
  if (place.holy) {
    const c = CITIES[place.key]
    const hotels = await cached(`hotels:${place.key}:${language}`, SIX_HOURS, async () => {
      const { data } = await liteApi.listHotels({ ...c, limit: 400, language })
      return (data ?? [])
        .filter((h) => h.latitude && h.longitude)
        .map((h) => ({ ...h, distance_m: distanceMeters(c, h) }))
        .sort((a, b) => a.distance_m - b.distance_m)
    })
    return { hotels, distance_to: "haram" as const }
  }
  const hotels = await cached(`hotels:${place.country}:${place.city}:${language}`, SIX_HOURS, async () => {
    let { data } = await liteApi.listHotels({ cityName: place.city, countryCode: place.country, limit: 400, language })
    // The city's name may differ at the supplier: look around its airport instead.
    if (!data?.length && place.latitude != null && place.longitude != null) {
      ;({ data } = await liteApi.listHotels({ latitude: place.latitude, longitude: place.longitude, radius: 30_000, countryCode: place.country, limit: 400, language }))
    }
    const located = (data ?? []).filter((h) => h.latitude && h.longitude)
    if (!located.length) return []
    const centre = centreOf(located)
    return located
      .map((h) => ({ ...h, distance_m: distanceMeters(centre, h) }))
      .sort((a, b) => a.distance_m - b.distance_m)
  })
  return { hotels, distance_to: "centre" as const }
}

export async function searchHotels(p: SearchParams) {
  const language = p.language ?? "en"
  const pct = p.markup ?? markupPercent()
  // Closest hotels first: for Umrah groups, walking distance to the Haram matters most.
  const { hotels: all, distance_to } = await cityHotels(p.city, language)
  const candidates = all.slice(0, p.limit ?? 60)
  if (!candidates.length) {
    return []
  }

  const res = await liteApi
    .rates({
      hotelIds: candidates.map((h) => h.id),
      occupancies: p.occupancies,
      checkin: p.checkin,
      checkout: p.checkout,
      currency: "SAR",
      guestNationality: "SA",
      timeout: 10,
    })
    .catch((e) => {
      // 2001 = nothing available for these dates: an empty result, not an error.
      if (String((e as any).supplierCode) === "2001") {
        return { data: [] }
      }
      throw e
    })

  const byId = new Map<string, LiteHotel & { distance_m: number }>(
    candidates.map((h) => [h.id, h])
  )

  return (res.data ?? [])
    .map((r) => {
      const h = byId.get(r.hotelId)
      if (!h || !r.roomTypes?.length) {
        return null
      }
      const cheapest = r.roomTypes.reduce((min, o) =>
        o.offerRetailRate.amount < min.offerRetailRate.amount ? o : min
      )
      return {
        id: h.id,
        name: h.name,
        stars: h.stars ?? null,
        rating: h.rating ?? null,
        review_count: h.reviewCount ?? null,
        address: h.address ?? null,
        photo: h.thumbnail || h.main_photo || null,
        distance_m: h.distance_m,
        /** What distance_m is measured to. */
        distance_to,
        from_price: sellPrice(cheapest.offerRetailRate.amount, pct),
        currency: "SAR",
        offers_count: r.roomTypes.length,
        free_cancellation: r.roomTypes.some(
          (o) => o.rates.every((x) => x.cancellationPolicies?.refundableTag === "RFN")
        ),
        board_types: [...new Set(r.roomTypes.flatMap((o) => o.rates.map((x) => x.boardName)))].slice(0, 4),
      }
    })
    .filter((h): h is NonNullable<typeof h> => Boolean(h))
    .sort((a, b) => a.distance_m - b.distance_m)
}

export async function hotelDetails(hotelId: string, language: "ar" | "en" = "en") {
  return cached(`hotel:${hotelId}:${language}`, SIX_HOURS, async () => {
    const { data } = await liteApi.getHotel(hotelId, language)
    // In Makkah or Madinah (within 25 km), say how far the Haram is.
    const near = (["makkah", "madinah"] as CityKey[])
      .map((c) => ({ city: c, d: distanceMeters(CITIES[c], data.location ?? {}) }))
      .sort((a, b) => a.d - b.d)
      .find((n) => Number.isFinite(n.d) && n.d <= 25_000)
    return {
      id: data.id,
      name: data.name,
      stars: data.starRating ?? null,
      rating: data.rating ?? null,
      review_count: data.reviewCount ?? null,
      address: data.address ?? null,
      city: near?.city ?? null,
      city_name: (data.city as string | undefined) ?? null,
      distance_m: near?.d ?? null,
      description: data.hotelDescription ?? "",
      important_information: data.hotelImportantInformation ?? "",
      facilities: (data.hotelFacilities ?? []).slice(0, 24),
      images: (data.hotelImages ?? [])
        .slice(0, 12)
        .map((i: any) => ({ url: i.urlHd || i.url, caption: i.caption ?? "" })),
      checkin_time: data.checkinCheckoutTimes?.checkin_start ?? null,
      checkout_time: data.checkinCheckoutTimes?.checkout ?? null,
      location: data.location ?? null,
    }
  })
}

/** Offers for one hotel, priced for agencies and sorted cheapest first. */
export async function hotelOffers(
  hotelId: string,
  p: { checkin: string; checkout: string; occupancies: Occupancy[]; markup?: number }
) {
  const pct = p.markup ?? markupPercent()
  const res = await liteApi
    .rates({
      hotelIds: [hotelId],
      occupancies: p.occupancies,
      checkin: p.checkin,
      checkout: p.checkout,
      currency: "SAR",
      guestNationality: "SA",
      timeout: 12,
    })
    .catch((e) => {
      if (String((e as any).supplierCode) === "2001") {
        return { data: [] }
      }
      throw e
    })

  const offers: LiteOffer[] = res.data?.[0]?.roomTypes ?? []
  return offers
    .map((o) => {
      const allRefundable = o.rates.every((r) => r.cancellationPolicies?.refundableTag === "RFN")
      return {
        offer_id: o.offerId,
        total: sellPrice(o.offerRetailRate.amount, pct),
        currency: "SAR",
        refundable: allRefundable,
        rooms: o.rates.map((r) => ({
          occupancy_number: r.occupancyNumber,
          name: r.name,
          board: r.boardName,
          board_type: r.boardType,
          adults: r.adultCount,
          children: r.childCount,
          cancellation: mapCancellation(r.cancellationPolicies, pct),
        })),
      }
    })
    .sort((a, b) => a.total - b.total)
    .slice(0, 60)
}
