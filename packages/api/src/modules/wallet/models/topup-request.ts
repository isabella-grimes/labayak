import { model } from "@medusajs/framework/utils"

/**
 * An agency's claim that it sent a bank transfer. Nothing is credited until an
 * admin checks the bank statement and approves the request.
 */
const TopupRequest = model
  .define("wallet_topup_request", {
    id: model.id({ prefix: "wtr" }).primaryKey(),
    customer_id: model.text(),
    amount: model.bigNumber(),
    currency_code: model.text().default("sar"),
    bank_name: model.text(),
    transfer_reference: model.text(),
    transfer_date: model.dateTime().nullable(),
    receipt_url: model.text().nullable(),
    note: model.text().nullable(),
    status: model.enum(["pending", "approved", "rejected"]).default("pending"),
    reviewed_by: model.text().nullable(),
    reviewed_at: model.dateTime().nullable(),
    admin_note: model.text().nullable(),
    transaction_id: model.text().nullable(),
  })
  .indexes([{ on: ["customer_id"] }, { on: ["status"] }])

export default TopupRequest
