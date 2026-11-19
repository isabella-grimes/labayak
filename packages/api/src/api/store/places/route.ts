import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { searchPlaces } from "../../../lib/places"
import type { StorePlaceSearchType } from "../../validators/places"

/**
 * GET /store/places?q=dac&for=flights|hotels&lang=en
 * Airports, IATA city codes and cities for the search boxes: a code (JED),
 * a city (Dhaka, جدة) or a country (Pakistan) all match.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.validatedQuery as unknown as StorePlaceSearchType
  res.setHeader("Cache-Control", "public, max-age=3600")
  res.json({ places: searchPlaces(q.q, { purpose: q.for, lang: q.lang, limit: q.limit }) })
}
