import { z } from "@medusajs/framework/zod"

const text = (max: number) => z.string().trim().max(max)

export const AgentAddItem = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("service"), listing_id: z.string().startsWith("svl_") }),
  z.object({
    kind: z.enum(["flight", "hotel", "custom"]),
    title: text(200).min(2),
    provider_name: text(120).nullish(),
    unit_cost: z.coerce.number().min(0).max(10_000_000),
    details: z.record(z.string(), z.union([z.string().max(300), z.number(), z.boolean(), z.null()])).optional(),
  }),
])
export type AgentAddItemType = z.infer<typeof AgentAddItem>

export const AgentUpdatePackage = z
  .object({
    title: text(160),
    title_ar: text(160).nullable(),
    description: text(3000).nullable(),
    description_ar: text(3000).nullable(),
    origin_country: z.string().trim().length(2).toLowerCase(),
    origin_city: text(80).nullable(),
    departure_date: z.coerce.date().nullable(),
    return_date: z.coerce.date().nullable(),
    nights_makkah: z.coerce.number().int().min(0).max(60),
    nights_madinah: z.coerce.number().int().min(0).max(60),
    price_per_person: z.coerce.number().positive().max(10_000_000),
    seats_total: z.coerce.number().int().min(1).max(5000),
    lead_seller_id: z.string().startsWith("sel_"),
    remove_item_id: z.string(),
    submit: z.boolean(),
  })
  .partial()
export type AgentUpdatePackageType = z.infer<typeof AgentUpdatePackage>

export const ProviderReviewPackage = z.object({
  action: z.enum(["accept", "reject", "publish", "unpublish", "feature", "unfeature"]),
  note: text(500).nullish(),
})
export type ProviderReviewPackageType = z.infer<typeof ProviderReviewPackage>

export const AdminUpdatePackage = z.object({
  action: z.enum(["unpublish", "publish", "feature", "unfeature", "close"]),
  note: text(500).nullish(),
})
export type AdminUpdatePackageType = z.infer<typeof AdminUpdatePackage>

/** Services a Nusuk Umrah package can include (same names as on Nusuk). */
export const PACKAGE_SERVICES = [
  "visa", "insurance", "umrah_services", "air_travel", "catering", "intercity_transport",
  "airport_transfer", "meet_greet", "sightseeing", "guide",
] as const

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-31")

/**
 * A provider's own package, e.g. one it already sells on Nusuk Umrah. The
 * Nusuk link must point to a package page on umrah.nusuk.sa.
 */
export const ProviderPackage = z
  .object({
    source_url: z
      .string()
      .trim()
      .regex(/^https:\/\/umrah\.nusuk\.sa\/(available-packages|gift-package)\/[0-9a-f-]{36}\/?$/i, "Paste the link of your package page on umrah.nusuk.sa")
      .nullish(),
    title: text(200).min(3),
    title_ar: text(200).nullish(),
    description: text(4000).nullish(),
    description_ar: text(4000).nullish(),
    package_type: text(120).nullish(),
    price_per_person: z.coerce.number().positive().max(1_000_000),
    seats_total: z.coerce.number().int().min(1).max(10000),
    travel_from: day,
    travel_until: day,
    nights_makkah: z.coerce.number().int().min(0).max(60),
    nights_madinah: z.coerce.number().int().min(0).max(60),
    // Empty: open to customers from any country.
    origin_country: z.string().trim().toLowerCase().length(2).nullish(),
    origin_city: text(120).nullish(),
    hotels: z
      .array(z.object({ city: z.enum(["makkah", "madinah"]), name: text(200).min(2), stars: z.coerce.number().int().min(1).max(5).nullish() }))
      .max(4)
      .default([]),
    transport: text(200).nullish(),
    services: z.array(z.enum(PACKAGE_SERVICES)).max(PACKAGE_SERVICES.length).default([]),
    extras: text(1000).nullish(),
    cancellation_policy: text(3000).nullish(),
    cancellation_policy_ar: text(3000).nullish(),
  })
  .refine((p) => p.travel_until >= p.travel_from, { message: "The travel period ends before it starts", path: ["travel_until"] })
  .refine((p) => p.nights_makkah + p.nights_madinah > 0, { message: "Add the nights in Makkah or Madinah", path: ["nights_makkah"] })
export type ProviderPackageType = z.infer<typeof ProviderPackage>

export const StoreCreateBooking = z.object({
  travellers: z.coerce.number().int().min(1).max(500),
  // Required for packages with a travel period.
  travel_date: day.nullish(),
  lead_name: text(120).min(2),
  phone: text(30).min(5),
  nationality: text(80).nullish(),
  notes: text(1000).nullish(),
  payment_method: z.enum(["card", "bank_transfer"]),
})
export type StoreCreateBookingType = z.infer<typeof StoreCreateBooking>

export const StoreBookingPayment = z.discriminatedUnion("action", [
  z.object({ action: z.literal("card_intent") }),
  z.object({ action: z.literal("card_confirm") }),
  z.object({ action: z.literal("bank_transfer"), bank_name: text(120).min(2), reference: text(120).min(3) }),
  z.object({ action: z.literal("cancel") }),
])
export type StoreBookingPaymentType = z.infer<typeof StoreBookingPayment>

export const AdminReviewBooking = z.object({
  action: z.enum(["confirm_payment", "reject_payment", "cancel"]),
  note: text(500).nullish(),
})
export type AdminReviewBookingType = z.infer<typeof AdminReviewBooking>

export const AgentUpdateBooking = z.object({
  status: z.enum(["documents", "with_provider"]),
  agent_note: text(1000).nullish(),
})
export type AgentUpdateBookingType = z.infer<typeof AgentUpdateBooking>

export const ProviderUpdateBooking = z.object({
  // "documents" only for the provider's own packages (no agency in between).
  status: z.enum(["documents", "completed"]),
  provider_note: text(1000).nullish(),
})
export type ProviderUpdateBookingType = z.infer<typeof ProviderUpdateBooking>

export const StoreFlightSearch = z.object({
  origin: z.string().trim().length(3).toUpperCase(),
  destination: z.string().trim().length(3).toUpperCase(),
  depart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  return: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  adults: z.coerce.number().int().min(1).max(9).default(1),
  /** Ages 2–11. */
  children: z.coerce.number().int().min(0).max(8).default(0),
  /** Under 2, on an adult's lap: at most one per adult. */
  infants: z.coerce.number().int().min(0).max(9).default(0),
}).refine((q) => q.adults + q.children + q.infants <= 9, "Up to 9 travellers per search")
  .refine((q) => q.infants <= q.adults, "Each infant needs an adult")
export type StoreFlightSearchType = z.infer<typeof StoreFlightSearch>

export const VendorCreateServiceType = z.object({
  name: text(80).min(2),
  name_ar: text(80).nullish(),
  description: text(300).nullish(),
  description_ar: text(300).nullish(),
  pricing_units: z.array(z.string()).min(1).max(7),
})
export type VendorCreateServiceTypeType = z.infer<typeof VendorCreateServiceType>
