import { model } from "@medusajs/framework/utils"

/**
 * An Umrah package built by an agency from flights, hotels and provider
 * services. The agency sends it to one lead provider, who accepts it and
 * publishes it to the customer site at the agency's fixed price per person.
 */
const UmrahPackage = model
  .define("umrah_package", {
    id: model.id({ prefix: "pkg" }).primaryKey(),
    agency_customer_id: model.text(),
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
