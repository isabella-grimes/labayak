import { model } from "@medusajs/framework/utils"

/**
 * A customer-site order paid by bank transfer. Created when the order is
 * placed (awaiting_transfer); the customer adds the transfer details
 * (submitted); an admin confirms the money arrived (confirmed, payment
 * captured) or sends it back with a note (rejected → customer resubmits).
 */
const OrderTransfer = model
  .define("order_transfer", {
    id: model.id({ prefix: "otr" }).primaryKey(),
    order_group_id: model.text(),
    cart_id: model.text().nullable(),
    customer_id: model.text().nullable(),
    amount: model.bigNumber(),
    currency_code: model.text().default("sar"),
    status: model.enum(["awaiting_transfer", "submitted", "confirmed", "rejected", "cancelled"]).default("awaiting_transfer"),
    bank_name: model.text().nullable(),
    transfer_reference: model.text().nullable(),
    transfer_date: model.dateTime().nullable(),
    note: model.text().nullable(),
    submitted_at: model.dateTime().nullable(),
    admin_note: model.text().nullable(),
    reviewed_by: model.text().nullable(),
    reviewed_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["order_group_id"], unique: true, where: "deleted_at IS NULL" }, { on: ["status"] }, { on: ["customer_id"] }])

export default OrderTransfer
