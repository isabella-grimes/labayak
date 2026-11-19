import { model } from "@medusajs/framework/utils"

/**
 * An agency buying a package directly (for its own customers), paid from its
 * wallet (instantly) or by bank transfer (an admin confirms). The items and
 * cost are copied from the package at purchase time. Once paid, an admin
 * assigns the work to the departments.
 */
const PackagePurchase = model
  .define("package_purchase", {
    id: model.id({ prefix: "ppur" }).primaryKey(),
    package_id: model.text(),
    agency_customer_id: model.text(),
    agency_name: model.text().nullable(),
    package_title: model.text().nullable(),
    items: model.json(),
    travellers: model.number(),
    departure_date: model.dateTime().nullable(),
    return_date: model.dateTime().nullable(),
    // The agency's own reference for the group, e.g. "March group 2".
    group_name: model.text().nullable(),
    notes: model.text().nullable(),
    cost_total: model.bigNumber(),
    currency_code: model.text().default("sar"),
    payment_method: model.enum(["wallet", "bank_transfer"]),
    // wallet: confirmed at once. bank_transfer: unpaid → submitted → confirmed | rejected
    payment_status: model.enum(["unpaid", "submitted", "confirmed", "rejected"]).default("unpaid"),
    payment_reference: model.text().nullable(),
    bank_name: model.text().nullable(),
    wallet_transaction_id: model.text().nullable(),
    paid_at: model.dateTime().nullable(),
    // pending → paid → assigned → in_progress → completed | cancelled
    status: model.enum(["pending", "paid", "assigned", "in_progress", "completed", "cancelled"]).default("pending"),
    admin_note: model.text().nullable(),
    confirmed_by: model.text().nullable(),
    confirmed_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["agency_customer_id"] }, { on: ["package_id"] }, { on: ["status"] }])

export default PackagePurchase
