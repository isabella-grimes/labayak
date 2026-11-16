import { model } from "@medusajs/framework/utils"

/**
 * An Umrah package built by an agency from flights, hotels and provider
 * services. The agency sends it to one lead provider, who accepts it and
 * publishes it to the customer site at the agency's fixed price per person.
 *
 * A provider can also publish its own package (source "provider"), for
 * example one it already sells on Nusuk Umrah: then there is no agency, the
 * package has a travel period instead of fixed dates, and each customer
 * picks a travel date within it.
 */
const UmrahPackage = model
  .define("umrah_package", {
    id: model.id({ prefix: "pkg" }).primaryKey(),
    // Empty for a provider's own package.
    agency_customer_id: model.text().nullable(),
    source: model.enum(["agency", "provider"]).default("agency"),
    // The provider's own Nusuk Umrah listing this package was imported from.
    source_url: model.text().nullable(),
    // Category as on Nusuk, e.g. "Luxury Makkah and Madinah".
    package_type: model.text().nullable(),
    // Travel period of a provider package: customers pick a date inside it.
    travel_from: model.dateTime().nullable(),
    travel_until: model.dateTime().nullable(),
    cancellation_policy: model.text().nullable(),
    cancellation_policy_ar: model.text().nullable(),
    agency_name: model.text().nullable(),
    lead_seller_id: model.text().nullable(),
    title: model.text().nullable(),
    title_ar: model.text().nullable(),
    description: model.text().nullable(),
    description_ar: model.text().nullable(),
    // Where the travellers live: customers search packages by this.
    origin_country: model.text().nullable(), // ISO-2, lower case
    origin_city: model.text().nullable(),
    departure_date: model.dateTime().nullable(),
    return_date: model.dateTime().nullable(),
    nights_makkah: model.number().default(0),
    nights_madinah: model.number().default(0),
    // Fixed selling price per person, set by the agency.
    price_per_person: model.bigNumber().nullable(),
    currency_code: model.text().default("sar"),
    seats_total: model.number().default(0),
    seats_sold: model.number().default(0),
    // Components: flights and hotels (reference prices from search) and
    // provider services (copied from the listing). See lib/packages.
    items: model.json(),
    status: model
      .enum(["draft", "submitted", "accepted", "rejected", "published", "unpublished", "closed"])
      .default("draft"),
    featured: model.boolean().default(false),
    provider_note: model.text().nullable(),
    submitted_at: model.dateTime().nullable(),
    reviewed_at: model.dateTime().nullable(),
    published_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["agency_customer_id"] }, { on: ["lead_seller_id"] }, { on: ["status"] }, { on: ["origin_country"] }])

export default UmrahPackage
