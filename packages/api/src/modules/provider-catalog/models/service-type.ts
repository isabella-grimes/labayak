import { model } from "@medusajs/framework/utils"

/**
 * A kind of service providers can offer (Visa, Transport, Catering…).
 * Managed by the admin. `fields` describes the extra details a provider fills
 * in for each listing of this type, so new types need no code changes:
 *   [{ key, label, label_ar, type: "text"|"number"|"select", options?, required? }]
 * `pricing_units` limits how listings of this type can be priced.
 */
const ServiceType = model
  .define("service_type", {
    id: model.id({ prefix: "svt" }).primaryKey(),
    handle: model.text().unique(),
    name: model.text(),
    name_ar: model.text().nullable(),
    description: model.text().nullable(),
    description_ar: model.text().nullable(),
    icon: model.text().nullable(),
    fields: model.json().nullable(),
    pricing_units: model.json().nullable(),
    // The department (its handle) whose teams sell this type.
    department: model.text().nullable(),
    // Set when a provider (not the admin) created this type.
    created_by_seller_id: model.text().nullable(),
    is_active: model.boolean().default(true),
    rank: model.number().default(0),
  })

export default ServiceType
