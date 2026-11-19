import { settings } from "../settings"
/** Holy sites used as the centre of Umrah hotel searches. */
export const CITIES = {
  makkah: { latitude: 21.4225, longitude: 39.8262, radius: 3000 },
  madinah: { latitude: 24.4672, longitude: 39.6111, radius: 3000 },
} as const
export type CityKey = keyof typeof CITIES

/**
 * Labayak's margin on hotels, per site: agencies (b2b) get trade prices,
 * the public site (b2c) a retail markup.
 */
export const markupPercent = (mode: "b2b" | "b2c" = "b2b") => {
  // Set in Admin → Integrations; otherwise the server's .env, then the default.
  const saved = mode === "b2c" ? settings().hotels.markup_b2c : settings().hotels.markup_b2b
  if (saved !== null) return saved
  const [raw, fallback] =
    mode === "b2c"
      ? [process.env.HOTEL_MARKUP_PERCENT_B2C, 15]
      : [process.env.HOTEL_MARKUP_PERCENT, 8]
  const v = Number(raw ?? fallback)
  return Number.isFinite(v) && v >= 0 && v <= 100 ? v : fallback
}

/** Buyer price = LiteAPI net price + Labayak markup, rounded to halalas. */
export const sellPrice = (net: number, pct = markupPercent()) =>
  Math.round(net * (1 + pct / 100) * 100) / 100

/** Walking distance matters most for Umrah; this is straight-line metres. */
export function distanceMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
) {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.latitude - a.latitude)
  const dLon = toRad(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(h)))
}

/** Rate cancellation policies, with amounts converted to agency prices. */
export function mapCancellation(
  policies: { cancelPolicyInfos?: any[]; refundableTag?: string } | undefined,
  pct = markupPercent()
) {
  return {
    refundable: policies?.refundableTag === "RFN",
    policies: (policies?.cancelPolicyInfos ?? []).map((p) => ({
      // Fee applies if cancelled after this time.
      after: p.cancelTime,
      timezone: p.timezone,
      fee: sellPrice(Number(p.amount), pct),
      currency: p.currency,
    })),
  }
}
