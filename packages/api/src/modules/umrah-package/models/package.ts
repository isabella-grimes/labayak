import { model } from "@medusajs/framework/utils"

/**
 * An Umrah package an agency builds from the departments' services and
 * GraceLink Travel flights and hotels. The agency can buy it directly
 * (package_purchase), and/or publish it to the customer site at its own
 * price per person; each customer booking then credits the agency's profit
 * (price minus cost per seat) to its wallet. Items are locked while the
 * package is published.
 *
 * (lead_seller_id, provider_note, submitted/accepted/rejected are from the
 * earlier provider-review flow and are no longer used.)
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
    // Umrah or Hajj. Hajj packages carry their season and details (class,
    // Mina camp, shifting) in hajj_details; hajj_year is set when published.
    trip_type: model.enum(["umrah", "hajj"]).default("umrah"),
    hajj_year: model.number().nullable(),
    hajj_details: model.json().nullable(),
    // Fixed selling price per person, set by the agency.
    price_per_person: model.bigNumber().nullable(),
    // Fixed when published: per-person costs plus fixed costs shared over the
    // seats. Customer bookings use it to work out the agency's profit.
    cost_per_seat: model.bigNumber().nullable(),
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
  .indexes([{ on: ["agency_customer_id"] }, { on: ["lead_seller_id"] }, { on: ["status"] }, { on: ["origin_country"] }, { on: ["trip_type"] }])

export default UmrahPackage
