import { resolveHotelCity } from "../../lib/places"
import { z } from "@medusajs/framework/zod"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

/**
 * One entry per room, comma-separated: adults, then optional child ages after
 * a colon. "2:5-8,2" → room 1 with 2 adults and children aged 5 and 8,
 * room 2 with 2 adults. Plain "2,2,3" still works.
 */
const roomsParam = z
  .string()
  .default("2")
  .transform((v) =>
    v.split(",").map((room) => {
      const [adults, ages = ""] = room.trim().split(":")
      return { adults: Number(adults), children: ages ? ages.split("-").map(Number) : [] }
    })
  )
  .refine(
    (rooms) =>
      rooms.length >= 1 &&
      rooms.length <= 9 &&
      rooms.every(
        (r) =>
          Number.isInteger(r.adults) && r.adults >= 1 && r.adults <= 4 &&
          r.children.length <= 3 &&
          r.children.every((a) => Number.isInteger(a) && a >= 0 && a <= 17)
      ),
    "rooms must be 1–9 rooms, each with 1–4 adults and up to 3 children aged 0–17"
  )

const stay = z
  .object({ checkin: isoDate, checkout: isoDate, rooms: roomsParam })
  .refine(
    ({ checkin, checkout }) => {
      const a = new Date(checkin + "T00:00:00Z").getTime()
      const b = new Date(checkout + "T00:00:00Z").getTime()
      const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime()
      const nights = (b - a) / 86_400_000
      return a >= today && nights >= 1 && nights <= 30
    },
    { message: "Check-in must be today or later, for 1–30 nights" }
  )

export const StoreHotelSearch = z
  .object({
    /** makkah, madinah, or any airport / city code (JED, DAC, LON …). */
    city: z
      .string()
      .trim()
      .refine((v) => resolveHotelCity(v) !== null, "Choose a city from the list (for example Makkah, JED for Jeddah, DAC for Dhaka)"),
    lang: z.enum(["ar", "en"]).optional(),
  })
  .and(stay)
export type StoreHotelSearchType = z.infer<typeof StoreHotelSearch>

export const StoreHotelDetail = z.object({ lang: z.enum(["ar", "en"]).optional() }).and(stay)
export type StoreHotelDetailType = z.infer<typeof StoreHotelDetail>

export const StoreCreateHotelQuote = z.object({
  offer_id: z.string().min(10),
  hotel_id: z.string().min(2),
  lang: z.enum(["ar", "en"]).optional(),
})
export type StoreCreateHotelQuoteType = z.infer<typeof StoreCreateHotelQuote>

const name = z.string().trim().min(1).max(60)
export const StoreBookHotel = z.object({
  quote_id: z.string().startsWith("hbk_"),
  holder: z
    .object({
      firstName: name,
      lastName: name,
      email: z.string().email(),
      phone: z.string().max(30).optional(),
    })
    .optional(),
  guests: z
    .array(
      z.object({
        occupancyNumber: z.number().int().min(1).max(9),
        firstName: name,
        lastName: name,
        email: z.string().email().optional(),
        remarks: z.string().max(200).optional(),
      })
    )
    .min(1)
    .max(9),
})
export type StoreBookHotelType = z.infer<typeof StoreBookHotel>
