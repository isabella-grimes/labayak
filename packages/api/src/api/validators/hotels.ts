import { z } from "@medusajs/framework/zod"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

/** "2,2,3" → three rooms with 2, 2 and 3 adults. */
const roomsParam = z
  .string()
  .default("2")
  .transform((v) => v.split(",").map((n) => Number(n.trim())))
  .refine(
    (rooms) =>
      rooms.length >= 1 &&
      rooms.length <= 9 &&
      rooms.every((n) => Number.isInteger(n) && n >= 1 && n <= 4),
    "rooms must be 1–9 comma-separated adult counts between 1 and 4"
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
    city: z.enum(["makkah", "madinah"]),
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
