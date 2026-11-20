import { createHmac, timingSafeEqual } from "crypto"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Signed price offers. Flight and hotel prices come from a live search on the
 * server; the agent's browser only ever gets them back as a signed token. When
 * the agent adds the flight or hotel to a package, the server checks the
 * signature and takes the price and details from the token, never from the
 * browser. A token belongs to one agent and expires.
 */

export type FlightOffer = {
  kind: "flight"
  title: string
  provider_name: string | null
  /** Per traveller. */
  unit_cost: number
  details: Record<string, string | number | boolean | null>
}
export type HotelOffer = {
  kind: "hotel"
  title: string
  provider_name: string | null
  /** For the whole stay, all rooms as searched. */
  unit_cost: number
  details: Record<string, string | number | boolean | null>
}
export type Offer = FlightOffer | HotelOffer

const TTL_MS = 6 * 60 * 60 * 1000 // prices move: a search result is good for 6 hours

function key() {
  const secret = process.env.OFFER_SECRET || process.env.JWT_SECRET || ""
  if (!secret) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "OFFER_SECRET or JWT_SECRET must be set")
  return createHmac("sha256", secret).update("labayak:offers:v1").digest()
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url")
const sign = (body: string) => createHmac("sha256", key()).update(body).digest()

export function signOffer(offer: Offer, customerId: string, now = Date.now()) {
  const body = b64(JSON.stringify({ o: offer, c: customerId, e: now + TTL_MS }))
  return `${body}.${b64(sign(body))}`
}

/** The offer inside a token, if the signature is good, it's this agent's and it hasn't expired. */
export function readOffer(token: string, customerId: string, now = Date.now()): Offer {
  const bad = (msg: string) => new MedusaError(MedusaError.Types.INVALID_DATA, msg)
  const [body, sig] = String(token).split(".")
  if (!body || !sig) throw bad("This price is not valid. Search again and add it from the results.")
  const expected = sign(body)
  const given = Buffer.from(sig, "base64url")
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw bad("This price is not valid. Search again and add it from the results.")
  }
  const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { o: Offer; c: string; e: number }
  if (data.c !== customerId) throw bad("This price is not valid. Search again and add it from the results.")
  if (!(data.e > now)) throw bad("This price is out of date. Search again to get today's price.")
  if (!(Number(data.o.unit_cost) > 0)) throw bad("This price is not valid.")
  return data.o
}
