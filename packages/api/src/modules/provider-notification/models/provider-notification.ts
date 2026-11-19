import { model } from "@medusajs/framework/utils"

/**
 * A notification in a provider's panel (the bell / Notifications page), for
 * example a new package request or a paid booking. Most are also emailed.
 */
const ProviderNotification = model
  .define("provider_notification", {
    id: model.id({ prefix: "pnot" }).primaryKey(),
    seller_id: model.text(),
    kind: model.text(),
    title: model.text(),
    title_ar: model.text().nullable(),
    body: model.text().nullable(),
    body_ar: model.text().nullable(),
    // Panel path to open, e.g. /package-requests.
    link: model.text().nullable(),
    // Stops the same reminder being sent twice (e.g. "expires soon").
    dedupe_key: model.text().nullable(),
    read_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["seller_id", "read_at"] }, { on: ["dedupe_key"], unique: true, where: "dedupe_key IS NOT NULL AND deleted_at IS NULL" }])

export default ProviderNotification
