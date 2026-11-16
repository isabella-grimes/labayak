import { model } from "@medusajs/framework/utils"

/**
 * A customer's booking of a published package. The customer pays the
 * platform (card or bank transfer); an admin confirms the payment; the
 * agency then handles the customer's documents and hands over to the lead
 * provider, who completes it.
 */
const PackageBooking = model
  .define("package_booking", {
    id: model.id({ prefix: "pkb" }).primaryKey(),
    package_id: model.text(),
    // Empty when the provider sells its own package: the provider then
    // handles the documents itself.
    agency_customer_id: model.text().nullable(),
    // Chosen by the customer for packages with a travel period.
    travel_date: model.dateTime().nullable(),
    lead_seller_id: model.text().nullable(),
    customer_id: model.text(),
    package_title: model.text().nullable(),
    travellers: model.number().default(1),
    lead_name: model.text(),
    email: model.text(),
    phone: model.text().nullable(),
    nationality: model.text().nullable(),
    notes: model.text().nullable(),
    price_per_person: model.bigNumber(),
    total: model.bigNumber(),
    currency_code: model.text().default("sar"),
    payment_method: model.enum(["card", "bank_transfer"]),
    // unpaid → submitted (card charged, or transfer reference sent) → confirmed by admin | rejected
    payment_status: model.enum(["unpaid", "submitted", "confirmed", "rejected"]).default("unpaid"),
    payment_reference: model.text().nullable(),
    bank_name: model.text().nullable(),
    paid_at: model.dateTime().nullable(),
    // pending → confirmed (payment verified) → documents (agency) → with_provider → completed | cancelled
    status: model.enum(["pending", "confirmed", "documents", "with_provider", "completed", "cancelled"]).default("pending"),
    admin_note: model.text().nullable(),
    agent_note: model.text().nullable(),
    provider_note: model.text().nullable(),
    confirmed_by: model.text().nullable(),
    confirmed_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["package_id"] }, { on: ["customer_id"] }, { on: ["agency_customer_id"] }, { on: ["lead_seller_id"] }, { on: ["status"] }])

export default PackageBooking
