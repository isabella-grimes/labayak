import { liteApiKey } from "../settings"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Minimal LiteAPI (Nuitee) client.
 * Search/content live on api.liteapi.travel; prebook/book/bookings on
 * book.liteapi.travel. The key decides sandbox (sand_…) vs production (prod_…).
 * Docs: https://docs.liteapi.travel
 */
const API = "https://api.liteapi.travel/v3.0"
const BOOK = "https://book.liteapi.travel/v3.0"

export const isLiteApiConfigured = () => Boolean(liteApiKey())
export const isLiteApiSandbox = () =>
  liteApiKey().startsWith("sand_")

export class LiteApiError extends MedusaError {
  /** LiteAPI error code, e.g. 2001 = no availability, 4016 = prebook timeout. */
  supplierCode: string
  constructor(code: number | string | undefined, message: string) {
    super(
      code === 2001 || code === "2001"
        ? MedusaError.Types.NOT_FOUND
        : MedusaError.Types.UNEXPECTED_STATE,
      message
    )
    this.supplierCode = String(code ?? "")
  }
}

async function call<T>(
  base: string,
  path: string,
  init: { method?: string; body?: unknown; timeoutMs?: number } = {}
): Promise<T> {
  // The key saved in Admin → Integrations, else the server's LITEAPI_KEY.
  const key = liteApiKey()
  if (!key) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Hotel search is not set up yet. Add the LiteAPI key in Admin → Integrations."
    )
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 30_000)
  try {
    const res = await fetch(`${base}${path}`, {
      method: init.method ?? "GET",
      headers: {
        "X-API-Key": key,
        accept: "application/json",
        ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
    })
    const json: any = await res.json().catch(() => ({}))
    // LiteAPI can answer 200 with an error object (e.g. 2001 = no availability).
    if (!res.ok || json?.error) {
      const err = json?.error ?? {}
      throw new LiteApiError(
        err.code,
        err.description || err.message || `Hotel supplier error (${res.status})`
      )
    }
    return json as T
  } catch (e: any) {
    if (e?.name === "AbortError") {
      throw new LiteApiError("timeout", "Hotel supplier did not respond in time")
    }
    throw e
  } finally {
    clearTimeout(timer)
  }
}

export type LiteHotel = {
  id: string
  name: string
  stars?: number
  rating?: number
  reviewCount?: number
  address?: string
  city?: string
  latitude: number
  longitude: number
  main_photo?: string
  thumbnail?: string
}

export type LiteRate = {
  rateId: string
  occupancyNumber: number
  name: string
  maxOccupancy: number
  adultCount: number
  childCount: number
  boardType: string
  boardName: string
  retailRate: { total: { amount: number; currency: string }[] }
  cancellationPolicies: {
    cancelPolicyInfos: { cancelTime: string; amount: number; currency: string; type: string; timezone: string }[]
    refundableTag: "RFN" | "NRFN" | string
  }
}

export type LiteOffer = {
  offerId: string
  rates: LiteRate[]
  offerRetailRate: { amount: number; currency: string }
  suggestedSellingPrice?: { amount: number; currency: string }
}

export const liteApi = {
  /** Live flight offers. legs: one for one-way, two for a return trip. */
  searchFlights(params: { legs: { origin: string; destination: string; date: string }[]; adults: number; children?: number; infants?: number }) {
    return call<{ data: { journeys: unknown[] }[] }>(API, "/flights/rates", {
      method: "POST",
      body: { legs: params.legs, adults: params.adults, children: params.children ?? 0, infants: params.infants ?? 0, currency: "SAR" },
      timeoutMs: 60_000,
    })
  },

  /** Hotels around a point, or in a named city (cityName + countryCode). */
  listHotels(params: {
    latitude?: number
    longitude?: number
    radius?: number
    cityName?: string
    countryCode?: string
    limit?: number
    language?: string
  }) {
    const q = new URLSearchParams({
      countryCode: params.countryCode ?? "SA",
      ...(params.cityName ? { cityName: params.cityName } : {}),
      ...(params.latitude != null && params.longitude != null
        ? { latitude: String(params.latitude), longitude: String(params.longitude), radius: String(params.radius ?? 3000) }
        : {}),
      limit: String(params.limit ?? 200),
      ...(params.language ? { language: params.language } : {}),
    })
    return call<{ data: LiteHotel[]; total: number }>(API, `/data/hotels?${q}`)
  },

  getHotel(hotelId: string, language?: string) {
    const q = new URLSearchParams({ hotelId, ...(language ? { language } : {}) })
    return call<{ data: any }>(API, `/data/hotel?${q}`)
  },

  rates(body: {
    hotelIds: string[]
    occupancies: { adults: number; children?: number[] }[]
    checkin: string
    checkout: string
    currency: string
    guestNationality: string
    timeout?: number
  }) {
    return call<{ data?: { hotelId: string; roomTypes: LiteOffer[] }[] }>(
      API,
      "/hotels/rates",
      { method: "POST", body: body, timeoutMs: ((body.timeout ?? 12) + 10) * 1000 }
    )
  },

  prebook(offerId: string) {
    // Prebook can take up to ~2 minutes.
    return call<{ data: any }>(BOOK, "/rates/prebook", {
      method: "POST",
      body: { offerId, usePaymentSdk: false },
      timeoutMs: 130_000,
    })
  },

  book(body: {
    prebookId: string
    clientReference: string
    holder: { firstName: string; lastName: string; email: string; phone?: string }
    guests: { occupancyNumber: number; firstName: string; lastName: string; email: string; remarks?: string }[]
  }) {
    return call<{ data: any }>(BOOK, "/rates/book", {
      method: "POST",
      // Labayak pays LiteAPI from its own account card (merchant of record);
      // the agency pays Labayak from its wallet.
      body: { ...body, payment: { method: "ACC_CREDIT_CARD" } },
      timeoutMs: 130_000,
    })
  },

  findByClientReference(clientReference: string) {
    return call<{ data: any[] }>(
      BOOK,
      `/bookings?clientReference=${encodeURIComponent(clientReference)}`
    )
  },

  cancel(bookingId: string) {
    return call<{
      data: { bookingId: string; status: string; cancellation_fee: number; refund_amount: number; currency: string }
    }>(BOOK, `/bookings/${encodeURIComponent(bookingId)}`, { method: "PUT" })
  },
}
