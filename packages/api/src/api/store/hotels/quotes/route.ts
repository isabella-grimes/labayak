import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { HOTEL_BOOKING_MODULE, HotelBookingModuleService } from "../../../../modules/hotel-booking"
import { hotelDetails } from "../../../../lib/liteapi/catalog"
import { isLiteApiSandbox, liteApi } from "../../../../lib/liteapi/client"
import { mapCancellation, markupPercent, sellPrice } from "../../../../lib/liteapi/pricing"
import { publicBooking } from "../../../../lib/liteapi/public-booking"
import type { StoreCreateHotelQuoteType } from "../../../validators/hotels"
import { assertApprovedAgency } from "../../../../lib/channels"
import { pricingMode } from "../../../../lib/security"
import { Modules } from "@medusajs/framework/utils"

const QUOTE_MINUTES = 20

/**
 * POST /store/hotels/quotes { offer_id, hotel_id }
 * Re-checks the price and availability with the supplier (prebook) and locks
 * the agency price on our side. Booking then only references this quote, so
 * the agency never sends a price we have to trust.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<StoreCreateHotelQuoteType>,
  res: MedusaResponse
) {
  const body = req.validatedBody
  const svc: HotelBookingModuleService = req.scope.resolve(HOTEL_BOOKING_MODULE)
  const mode = await pricingMode(req as any)
  if (mode === "b2b") {
    const customer = await req.scope
      .resolve(Modules.CUSTOMER)
      .retrieveCustomer(req.auth_context.actor_id, { select: ["id", "metadata"] })
    assertApprovedAgency(customer)
  }

  let prebook: any
  try {
    prebook = (await liteApi.prebook(body.offer_id)).data
  } catch (e: any) {
    if (String(e?.supplierCode) === "2001") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "This room is no longer available. Please choose another offer."
      )
    }
    throw e
  }

  if (prebook.hotelId !== body.hotel_id) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Offer does not match hotel")
  }

  const pct = markupPercent(mode)
  const rates: any[] = (prebook.roomTypes ?? []).flatMap((rt: any) => rt.rates ?? [])
  const net = Number(prebook.price)
  const refundable = rates.length > 0 && rates.every((r) => r.cancellationPolicies?.refundableTag === "RFN")
  const hotel = await hotelDetails(body.hotel_id, body.lang ?? "en").catch(() => null)

  const quote = await svc.createHotelBookings({
    customer_id: req.auth_context.actor_id,
    supplier: "liteapi",
    status: "quoted",
    hotel_id: prebook.hotelId,
    hotel_name: hotel?.name ?? prebook.hotelId,
    city: hotel?.city ?? hotel?.city_name ?? null,
    hotel_address: hotel?.address ?? null,
    hotel_photo: hotel?.images?.[0]?.url ?? null,
    checkin: prebook.checkin,
    checkout: prebook.checkout,
    rooms: rates.map((r) => ({
      occupancy_number: r.occupancyNumber,
      name: r.name,
      board: r.boardName,
      adults: r.adultCount,
      children: r.childCount,
    })),
    currency_code: String(prebook.currency ?? "SAR").toLowerCase(),
    net_amount: net,
    sell_amount: sellPrice(net, pct),
    markup_percent: pct,
    refundable,
    cancellation_policies: rates.map((r) => mapCancellation(r.cancellationPolicies, pct)),
    prebook_id: prebook.prebookId,
    quote_expires_at: new Date(Date.now() + QUOTE_MINUTES * 60_000),
    sandbox: isLiteApiSandbox(),
    channel: mode,
  } as any)

  res.status(201).json({
    quote: publicBooking(quote),
    price_changed: Number(prebook.priceDifferencePercent ?? 0) !== 0,
    cancellation_changed: Boolean(prebook.cancellationChanged),
  })
}
