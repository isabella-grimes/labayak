import { model } from "@medusajs/framework/utils"

/**
 * One service a provider offers, with its fee. Agencies only ever see
 * listings that are `approved` and `is_active`.
 *
 * Provider listings: created by an approved provider; any edit sends the
 * listing back to `pending` for admin review.
 *
 * Labayak-managed listings (`managed = true`, no seller): offered under a
 * company name and fulfilled by Labayak's own team, e.g. the Nusuk Umrah
 * companies for visas. The admin sets their fee directly.
 */
const ServiceListing = model
  .define("service_listing", {
    id: model.id({ prefix: "svl" }).primaryKey(),
    service_type_id: model.text(),
    seller_id: model.text().nullable(),
    managed: model.boolean().default(false),
    provider_name: model.text().nullable(),

    title: model.text(),
    title_ar: model.text().nullable(),
    description: model.text().nullable(),
    description_ar: model.text().nullable(),
    // Values for the service type's `fields`, e.g. { visa_kind: "umrah", processing_days: 3 }
    details: model.json().nullable(),

    fee: model.bigNumber().nullable(),
    currency_code: model.text().default("sar"),
    pricing_unit: model.text().default("per_person"),

    status: model.enum(["pending", "approved", "rejected"]).default("pending"),
    is_active: model.boolean().default(true),
    admin_note: model.text().nullable(),
    // Admin freeze on this one service. Unlike is_active, the provider can't undo it.
    frozen: model.boolean().default(false),
    frozen_reason: model.text().nullable(),
    reviewed_by: model.text().nullable(),
    reviewed_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["seller_id"] },
    { on: ["service_type_id", "status"] },
  ])

export default ServiceListing
