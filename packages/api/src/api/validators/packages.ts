import { isPlaceCode } from "../../lib/places"
import { z } from "@medusajs/framework/zod"

const text = (max: number) => z.string().trim().max(max)

/**
 * Services come from a listing; flights and hotels from a signed search
 * result (offer_token). Prices never come from the browser; only a display
 * title may (in the agent's language).
 */
export const AgentAddItem = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("service"), listing_id: z.string().startsWith("svl_") }),
  z.object({
    kind: z.enum(["flight", "hotel"]),
    offer_token: z.string().min(20).max(4000),
    title: text(200).min(2).optional(),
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
    trip_type: z.enum(["umrah", "hajj"]),
    hajj_details: z
      .object({
        class: z.enum(["economy", "standard", "premium", "vip"]).nullish(),
        mina_camp: text(200).nullish(),
        shifting: z.boolean().nullish(),
        nights_aziziyah: z.coerce.number().int().min(0).max(30).nullish(),
      })
      .nullable(),
    price_per_person: z.coerce.number().positive().max(10_000_000),
    seats_total: z.coerce.number().int().min(1).max(5000),
    remove_item_id: z.string(),
    // publish: put it on the customer site at price_per_person.
    action: z.enum(["publish", "unpublish"]),
  })
  .partial()
export type AgentUpdatePackageType = z.infer<typeof AgentUpdatePackage>

/** The agency buys a package directly for its own group. */
export const AgentPurchasePackage = z.object({
  travellers: z.coerce.number().int().min(1).max(5000),
  payment_method: z.enum(["wallet", "bank_transfer"]),
  group_name: text(120).nullish(),
  notes: text(1000).nullish(),
  departure_date: z.coerce.date().nullish(),
  return_date: z.coerce.date().nullish(),
})
export type AgentPurchasePackageType = z.infer<typeof AgentPurchasePackage>

export const AgentPurchasePayment = z.discriminatedUnion("action", [
  z.object({ action: z.literal("bank_transfer"), bank_name: text(120).min(2), reference: text(120).min(3) }),
  z.object({ action: z.literal("cancel") }),
])
export type AgentPurchasePaymentType = z.infer<typeof AgentPurchasePayment>

export const AdminReviewPurchase = z.object({
  action: z.enum(["confirm_payment", "reject_payment", "cancel"]),
  note: text(500).nullish(),
})
export type AdminReviewPurchaseType = z.infer<typeof AdminReviewPurchase>

/** The admin assigns a paid purchase's or booking's items to departments. */
export const AdminAssign = z.object({
  source_type: z.enum(["purchase", "booking"]),
  source_id: z.string().min(4),
  assignments: z.array(z.object({ item_id: z.string().min(2), seller_id: z.string().startsWith("sel_") })).min(1).max(100),
  note: text(500).nullish(),
})
export type AdminAssignType = z.infer<typeof AdminAssign>

export const VendorUpdateDepartmentOrder = z.object({
  status: z.enum(["in_progress", "completed"]),
  note: text(1000).nullish(),
})
export type VendorUpdateDepartmentOrderType = z.infer<typeof VendorUpdateDepartmentOrder>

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

export const StoreCreateBooking = z.object({
  travellers: z.coerce.number().int().min(1).max(500),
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
  // Moyasar: the browser hands over the payment id; the server checks it with Moyasar.
  z.object({ action: z.literal("moyasar_confirm"), payment_id: text(80).min(8) }),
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
  status: z.enum(["completed"]),
  provider_note: text(1000).nullish(),
})
export type ProviderUpdateBookingType = z.infer<typeof ProviderUpdateBooking>

const placeCode = (what: string) =>
  z
    .string()
    .trim()
    .toUpperCase()
    .refine(isPlaceCode, `Choose the ${what} airport or city from the list (for example JED for Jeddah, DAC for Dhaka)`)

export const StoreFlightSearch = z.object({
  origin: placeCode("departure"),
  destination: placeCode("arrival"),
  depart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  return: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  adults: z.coerce.number().int().min(1).max(9).default(1),
  /** Ages 2–11. */
  children: z.coerce.number().int().min(0).max(8).default(0),
  /** Under 2, on an adult's lap: at most one per adult. */
  infants: z.coerce.number().int().min(0).max(9).default(0),
}).refine((q) => q.adults + q.children + q.infants <= 9, "Up to 9 travellers per search")
  .refine((q) => q.infants <= q.adults, "Each infant needs an adult")
  .refine((q) => q.origin !== q.destination, "Departure and arrival must be different")
export type StoreFlightSearchType = z.infer<typeof StoreFlightSearch>

export const VendorCreateServiceType = z.object({
  name: text(80).min(2),
  name_ar: text(80).nullish(),
  description: text(300).nullish(),
  description_ar: text(300).nullish(),
  pricing_units: z.array(z.string()).min(1).max(7),
})
export type VendorCreateServiceTypeType = z.infer<typeof VendorCreateServiceType>
