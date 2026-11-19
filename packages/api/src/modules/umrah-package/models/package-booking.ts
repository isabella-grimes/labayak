import { model } from "@medusajs/framework/utils"

/**
 * A customer's booking of an agency's published package. The customer pays
 * Labayak (card or bank transfer); an admin confirms the payment, which
 * credits the agency's profit to its wallet; the admin then assigns the work
 * to the departments (department_order), who complete it.
 */
const PackageBooking = model
  .define("package_booking", {
    id: model.id({ prefix: "pkb" }).primaryKey(),
    package_id: model.text(),
    agency_customer_id: model.text(),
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
    // Departments' cost for these travellers (cost per seat x travellers) and
    // the agency's profit, credited to its wallet when the payment is confirmed.
    cost_total: model.bigNumber().nullable(),
    agency_profit: model.bigNumber().nullable(),
    profit_credited_at: model.dateTime().nullable(),
    profit_transaction_id: model.text().nullable(),
    currency_code: model.text().default("sar"),
    payment_method: model.enum(["card", "bank_transfer"]),
    // unpaid → submitted (card charged, or transfer reference sent) → confirmed by admin | rejected
    payment_status: model.enum(["unpaid", "submitted", "confirmed", "rejected"]).default("unpaid"),
    payment_reference: model.text().nullable(),
    bank_name: model.text().nullable(),
    paid_at: model.dateTime().nullable(),
    // pending → confirmed (payment verified) → assigned (to departments) → in_progress → completed | cancelled
    // (documents / with_provider are from the earlier flow)
    status: model
      .enum(["pending", "confirmed", "assigned", "in_progress", "documents", "with_provider", "completed", "cancelled"])
      .default("pending"),
    admin_note: model.text().nullable(),
    agent_note: model.text().nullable(),
    provider_note: model.text().nullable(),
    confirmed_by: model.text().nullable(),
    confirmed_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["package_id"] }, { on: ["customer_id"] }, { on: ["agency_customer_id"] }, { on: ["lead_seller_id"] }, { on: ["status"] }])

export default PackageBooking
