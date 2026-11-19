import { model } from "@medusajs/framework/utils"

/**
 * What plugins did: messages sent, invoices pushed to accounting, payments
 * checked. Shown in Admin → Plugins, and used to avoid sending the same
 * invoice twice (plugin_id + ref).
 */
const PluginLog = model
  .define("plugin_log", {
    id: model.id({ prefix: "plog" }).primaryKey(),
    plugin_id: model.text(),
    event: model.text(),
    status: model.enum(["ok", "error", "skipped"]),
    // The Labayak record it is about (booking, purchase, top-up…).
    ref: model.text().nullable(),
    message: model.text().nullable(),
    // The outside system's id (Odoo invoice id, WhatsApp message id…).
    external_id: model.text().nullable(),
  })
  .indexes([{ on: ["plugin_id", "created_at"] }, { on: ["plugin_id", "ref"] }])

export default PluginLog
