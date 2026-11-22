import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { requireAgency } from "../../../../lib/packages"
import { searchRoundTrip } from "../../../../lib/flights"
import { settings } from "../../../../lib/settings"
import type { StoreFlightSearchType } from "../../../validators/packages"

/**
 * POST /store/flights/search: live round-trip fares for agencies planning a
 * package (LiteAPI). Round trips only: an Umrah visa needs a return ticket.
 * Prices are a reference: flights are booked after the customer pays.
 */
export async function POST(req: MedusaRequest<StoreFlightSearchType>, res: MedusaResponse) {
  const agency = await requireAgency(req)
  if (!settings().flights.enabled) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Flight search is switched off at the moment.")
  }
  const q = req.validatedBody
  const { flights, count } = await searchRoundTrip(q, agency.id)
  res.json({ flights, count, adults: q.adults, children: q.children, infants: q.infants })
}
