import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import type { ICacheService } from "@medusajs/framework/types"
import { requireAgency } from "../../../../lib/packages"
import { lowestFare, nightsBetween, shiftDate } from "../../../../lib/flights"
import { settings } from "../../../../lib/settings"
import type { StoreFlightSearchType } from "../../../validators/packages"

const CACHE_SEC = 3 * 60 * 60 // fares for nearby dates: good enough for 3 hours
const AT_ONCE = 3

/**
 * POST /store/flights/calendar: the lowest adult fare for departures three
 * days either side of the searched date, keeping the same number of nights.
 * Seven searches at most, three at a time, each cached for three hours (and
 * shared between agencies: no prices are signed here).
 */
export async function POST(req: MedusaRequest<StoreFlightSearchType>, res: MedusaResponse) {
  await requireAgency(req)
  if (!settings().flights.enabled) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Flight search is switched off at the moment.")
  }
  const q = req.validatedBody
  const nights = nightsBetween(q.depart, q.return)
  const today = new Date().toISOString().slice(0, 10)
  const cache = req.scope.resolve<ICacheService>(Modules.CACHE)

  const dates = [-3, -2, -1, 0, 1, 2, 3]
    .map((d) => shiftDate(q.depart, d))
    .filter((d) => d >= today)
    .map((depart) => ({ depart, return: shiftDate(depart, nights) }))

  const out: { depart: string; return: string; per_adult: number | null; currency: string }[] = []
  const queue = [...dates]
  const work = async () => {
    for (let d = queue.shift(); d; d = queue.shift()) {
      const key = `flights:cal:${q.origin}:${q.destination}:${d.depart}:${d.return}:${q.adults}:${q.children}:${q.infants}`
      let hit: { per_adult: number; currency: string } | null | undefined
      try {
        hit = await cache.get(key)
      } catch {
        hit = undefined
      }
      if (hit === undefined || hit === null) {
        try {
          hit = await lowestFare({ ...q, depart: d.depart, return: d.return })
          await cache.set(key, hit ?? { per_adult: 0, currency: "SAR" }, CACHE_SEC).catch(() => undefined)
        } catch {
          hit = null
        }
      }
      out.push({ ...d, per_adult: hit && hit.per_adult > 0 ? hit.per_adult : null, currency: hit?.currency ?? "SAR" })
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  out.sort((a, b) => a.depart.localeCompare(b.depart))
  res.json({ nights, dates: out })
}
