import data from "./places.json"

/**
 * Airports, IATA city codes and cities for the flight and hotel search boxes.
 * Agents type a code ("JED", "DAC", "LON"), a city ("Jeddah", "Dhaka",
 * "جدة") or a country ("Bangladesh") and pick from one ranked list.
 *
 * Data: OurAirports (public domain), rebuilt with tools/build-places.py.
 */

type Lang = "en" | "ar"
export type PlacePurpose = "flights" | "hotels"

/** [code, airport name, city, country, lat, lon, size 1–3, other names] */
type AirportRow = [string, string, string, string, number, number, number, string[]]
type MetroRow = [string, string, string, string[]]

export type Place = {
  /** What the search sends: an IATA airport or city code, or makkah / madinah. */
  code: string
  kind: "airport" | "metro" | "city"
  name: string
  city: string
  country: string
  country_name: string
  /** Airports a city code covers (metro), or the city's airports (hotels). */
  airports?: string[]
  latitude?: number
  longitude?: number
}

const AIRPORTS = data.airports as AirportRow[]
const METROS = data.metros as MetroRow[]
const ARABIC = data.arabic as Record<string, string>

/** The two holy cities: hotels there are searched around the Haram. */
const HOLY = [
  { code: "makkah", city: "Makkah", ar: "مكة المكرمة", names: ["Makkah", "Mecca", "Makka", "Makkah Al Mukarramah", "مكة", "مكه"] },
  { code: "madinah", city: "Madinah", ar: "المدينة المنورة", names: ["Madinah", "Medina", "Madina", "Al Madinah", "MED", "المدينة"] },
] as const

const displayNames: Record<Lang, Intl.DisplayNames | null> = { en: null, ar: null }
export function countryName(code: string, lang: Lang = "en") {
  try {
    displayNames[lang] ??= new Intl.DisplayNames([lang], { type: "region" })
    return displayNames[lang]!.of(code) ?? code
  } catch {
    return (data.countries as Record<string, string>)[code] ?? code
  }
}

/** Lower-case, no accents, Arabic letters folded (أ إ آ → ا, ة → ه, ى → ي). */
export function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ـ/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
}

type Entry = {
  place: Omit<Place, "country_name">
  code: string
  size: number
  keys: string[] // normalised names: city first, then the rest
  country: string // normalised English country name
  countryAr: string
  cityAr?: string
}

let index: Entry[] | null = null
function entries() {
  if (index) return index
  const list: Entry[] = []
  for (const [code, name, city, country, latitude, longitude, size, aliases] of AIRPORTS) {
    const ar = ARABIC[code]
    list.push({
      place: { code, kind: "airport", name, city, country, latitude, longitude },
      code,
      size,
      keys: [city, ...aliases, ...(ar ? [ar] : []), name].map(normalize),
      country: normalize(countryName(country, "en")),
      countryAr: normalize(countryName(country, "ar")),
      cityAr: ar,
    })
  }
  for (const [code, city, country, airports] of METROS) {
    const ar = airports.map((a) => ARABIC[a]).find(Boolean)
    list.push({
      place: { code, kind: "metro", name: city, city, country, airports },
      code,
      size: 4,
      keys: [city, ...(ar ? [ar] : [])].map(normalize),
      country: normalize(countryName(country, "en")),
      countryAr: normalize(countryName(country, "ar")),
      cityAr: ar,
    })
  }
  return (index = list)
}

const byCode = () => new Map(entries().map((e) => [e.code, e]))
let codes: Map<string, Entry> | null = null
export function placeByCode(code: string) {
  codes ??= byCode()
  return codes.get(code.trim().toUpperCase()) ?? null
}

/** A typed value is a known airport or city code (for validating searches). */
export const isPlaceCode = (code: string) => placeByCode(code) !== null

/** Where Labayak's pilgrims and agents mostly fly from and to: ranked higher. */
const BOOST = new Set(
  "JED MED RUH DMM TIF YNB AHB TUU GIZ ELQ HOF DAC CGP ZYL KHI LHE ISB PEW MUX SKT LYP CGK SUB UPG KNO KUL PEN BKI DEL BOM HYD CCJ COK MAA BLR CCU CAI HBE IST SAW DXB AUH SHJ DOH KWI MCT BAH AMM BEY BGW TAS ALA LHR MAN JFK CMN ALG TUN LOS KAN ABV DSS NBO ADD".split(" ")
)

function score(e: Entry, q: string, upper: string) {
  let s = 0
  if (e.code === upper) s = 1000
  for (const [i, k] of e.keys.entries()) {
    const weight = i === 0 ? 1 : 0.8 // the city counts more than the airport's name
    if (k === q) s = Math.max(s, 800 * weight)
    else if (k.startsWith(q)) s = Math.max(s, 600 * weight)
    else if (k.split(" ").some((w) => w.startsWith(q))) s = Math.max(s, 400 * weight)
    else if (q.length >= 4 && k.includes(q)) s = Math.max(s, 150 * weight)
  }
  if (q.length >= 3 && (e.country === q || e.countryAr === q)) s = Math.max(s, 300)
  else if (q.length >= 3 && (e.country.startsWith(q) || e.countryAr.startsWith(q))) s = Math.max(s, 250)
  return s ? s + e.size * 20 + (BOOST.has(e.code) ? 90 : 0) : 0
}

const localise = (e: Entry, lang: Lang): Place => ({
  ...e.place,
  city: lang === "ar" && e.cityAr ? e.cityAr : e.place.city,
  country_name: countryName(e.place.country, lang),
})

/** Suggestions while popular places show for an empty box. */
const POPULAR: Record<PlacePurpose, string[]> = {
  flights: ["JED", "MED", "RUH", "DAC", "KHI", "LHE", "ISB", "CGK", "KUL", "CAI", "IST", "DXB"],
  hotels: ["JED", "RUH", "DXB", "DAC", "KHI", "IST", "CAI", "KUL"],
}

/**
 * Ranked places for a search box. For flights: airports and city codes. For
 * hotels: cities (one per city, named by its main airport's code), with
 * Makkah and Madinah first because they're searched around the Haram.
 */
export function searchPlaces(raw: string, opts: { purpose?: PlacePurpose; lang?: Lang; limit?: number } = {}) {
  const purpose = opts.purpose ?? "flights"
  const lang = opts.lang ?? "en"
  const limit = Math.min(opts.limit ?? 8, 20)
  const q = normalize(raw)
  const upper = raw.trim().toUpperCase()

  let ranked: Entry[]
  if (!q) {
    ranked = POPULAR[purpose].map((c) => placeByCode(c)).filter((e): e is Entry => !!e)
  } else {
    ranked = entries()
      .map((e) => ({ e, s: score(e, q, upper) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.e.code.localeCompare(b.e.code))
      .map((x) => x.e)
  }

  if (purpose === "flights") {
    return ranked.slice(0, limit).map((e) => localise(e, lang))
  }

  // Hotels: the holy cities, then one entry per remaining city.
  const out: Place[] = []
  const holy = HOLY.filter((h) => !q || h.names.some((n) => normalize(n).startsWith(q)) || normalize(h.ar).startsWith(q) || (h.code === "madinah" && upper === "MED"))
  for (const h of holy) {
    out.push({ code: h.code, kind: "city", name: h.city, city: lang === "ar" ? h.ar : h.city, country: "SA", country_name: countryName("SA", lang) })
  }
  const seen = new Set<string>(["SA:madinah"])
  for (const e of ranked) {
    const key = `${e.place.country}:${normalize(e.place.city)}`
    if (seen.has(key)) continue
    seen.add(key)
    const p = localise(e, lang)
    out.push({ ...p, kind: "city", name: e.place.city, airports: e.place.airports ?? [e.code] })
    if (out.length >= limit) break
  }
  return out.slice(0, limit)
}

export type HotelPlace =
  | { holy: true; key: "makkah" | "madinah" }
  | { holy: false; code: string; city: string; country: string; latitude?: number; longitude?: number }

/**
 * Where a hotel search looks. "makkah"/"madinah" (and MED) search around the
 * Haram; any other airport or city code searches that city.
 */
export function resolveHotelCity(value: string): HotelPlace | null {
  const v = value.trim()
  if (v === "makkah" || v === "madinah") return { holy: true, key: v }
  if (v.toUpperCase() === "MED") return { holy: true, key: "madinah" }
  const e = placeByCode(v)
  if (!e) return null
  if (e.place.country === "SA" && normalize(e.place.city) === "makkah") return { holy: true, key: "makkah" }
  return {
    holy: false,
    code: e.code,
    city: e.place.city,
    country: e.place.country,
    latitude: e.place.latitude,
    longitude: e.place.longitude,
  }
}
