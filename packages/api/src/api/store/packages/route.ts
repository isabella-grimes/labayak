import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { isBookable, pkgService, publicPackage } from "../../../lib/packages"

/**
 * GET /store/packages?type=umrah|hajj&country=pk&city=lahore&q=&sort=price|date|featured
 * Published packages customers can book, searched by where they live.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { country, city, q, sort, type } = req.query as Record<string, string | undefined>
  const rows = await pkgService(req).listUmrahPackages({ status: "published" }, { take: 2000 })
  const needle = (q ?? "").trim().toLowerCase()
  const cityNeedle = (city ?? "").trim().toLowerCase()
  const bookable = rows.filter((p) => isBookable(p))
  const list = bookable
    .filter((p) => !type || (p.trip_type ?? "umrah") === type)
    .filter((p) => !country || p.origin_country === country.toLowerCase())
    .filter((p) => !cityNeedle || (p.origin_city ?? "").toLowerCase().includes(cityNeedle))
    .filter((p) => !needle || [p.title, p.title_ar, p.description, p.agency_name].some((v) => (v ?? "").toLowerCase().includes(needle)))
    .map(publicPackage)
  const by: Record<string, (a: any, b: any) => number> = {
    price: (a, b) => a.price_per_person - b.price_per_person,
    date: (a, b) => new Date(a.departure_date).getTime() - new Date(b.departure_date).getTime(),
    featured: (a, b) => Number(b.featured) - Number(a.featured) || a.price_per_person - b.price_per_person,
  }
  list.sort(by[sort ?? "featured"] ?? by.featured)
  // Countries and cities that have packages, for the search form.
  const origins: Record<string, string[]> = {}
  for (const p of bookable) {
    if (!p.origin_country) continue
    origins[p.origin_country] ??= []
    if (p.origin_city && !origins[p.origin_country].includes(p.origin_city)) origins[p.origin_country].push(p.origin_city)
  }
  // How many of each trip type are on sale, for the Umrah / Hajj tabs.
  const types = { umrah: bookable.filter((p) => (p.trip_type ?? "umrah") === "umrah").length, hajj: bookable.filter((p) => p.trip_type === "hajj").length }
  res.json({ packages: list, count: list.length, origins, types })
}
