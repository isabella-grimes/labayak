/**
 * Hajj seasons. Hajj falls on 8–13 Dhul Hijjah; the Day of Arafah is the 9th.
 * Dates are the expected ones on Saudi Arabia's Umm al-Qura calendar and are
 * confirmed by the moon sighting, so checks allow a couple of days either way.
 * Add a line each year (source: the Umm al-Qura calendar).
 */
export const HAJJ_SEASONS: { year: number; hijri: number; arafah: string }[] = [
  { year: 2027, hijri: 1448, arafah: "2027-05-15" },
  { year: 2028, hijri: 1449, arafah: "2028-05-04" },
  { year: 2029, hijri: 1450, arafah: "2029-04-23" },
  { year: 2030, hijri: 1451, arafah: "2030-04-12" },
]

export const HAJJ_CLASSES = ["economy", "standard", "premium", "vip"] as const
export type HajjClass = (typeof HAJJ_CLASSES)[number]

export type HajjDetails = {
  /** Package class sold by the agency. */
  class?: HajjClass | null
  /** Mina tent / camp as described by the provider, e.g. "Category B, air-conditioned". */
  mina_camp?: string | null
  /** Shifting: the group stays in Aziziyah (near Mina) around the Hajj days. */
  shifting?: boolean | null
  /** Nights in Aziziyah for shifting packages. */
  nights_aziziyah?: number | null
}

const DAY = 86_400_000

/** The Hajj season a trip covers (by its departure date's year), if known. */
export function hajjSeasonFor(departure: Date | string | null | undefined) {
  if (!departure) return null
  const year = new Date(departure).getUTCFullYear()
  return HAJJ_SEASONS.find((s) => s.year === year) ?? null
}

/** The expected Hajj days of a season: 8 Dhul Hijjah (Tarwiyah) to 12 Dhul Hijjah. */
export function hajjDays(season: { arafah: string }) {
  const arafah = new Date(`${season.arafah}T00:00:00Z`).getTime()
  return { start: new Date(arafah - DAY), arafah: new Date(arafah), end: new Date(arafah + 3 * DAY) }
}

/**
 * Why these dates can't be a Hajj trip (null when they can). The group must
 * be in Makkah for the Hajj days: arrive by the expected 8th Dhul Hijjah and
 * stay until at least the expected 12th. Dates are Umm al-Qura expectations;
 * the moon sighting can move them, which agencies plan for as usual.
 */
export function hajjDatesProblem(departure: Date | string, ret: Date | string) {
  const season = hajjSeasonFor(departure)
  if (!season) return null
  const { start, end } = hajjDays(season)
  const fmt = (d: Date) => d.toISOString().slice(0, 10)
  const days = `the Hajj days are expected ${fmt(start)} to ${fmt(end)}, subject to the moon sighting`
  const dep = new Date(departure).getTime()
  const back = new Date(ret).getTime()
  if (back < start.getTime() || dep > end.getTime()) {
    return `These dates are outside the Hajj ${season.year} season: ${days}.`
  }
  if (dep > start.getTime()) return `For Hajj ${season.year} the group must arrive by ${fmt(start)}: ${days}.`
  if (back < end.getTime()) return `For Hajj ${season.year} the group must stay until at least ${fmt(end)}: ${days}.`
  return null
}
