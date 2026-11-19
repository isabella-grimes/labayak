import { model } from "@medusajs/framework/utils"

/**
 * A provider's application to offer a service type. Chosen at signup (or
 * requested later); an admin approves each one before the provider can list
 * services of that type.
 */
const ProviderServiceType = model
  .define("provider_service_type", {
    id: model.id({ prefix: "pst" }).primaryKey(),
    seller_id: model.text(),
    service_type_id: model.text(),
    status: model.enum(["requested", "approved", "rejected"]).default("requested"),
    admin_note: model.text().nullable(),
    // Approval time limit: after this date the provider must send updated
    // documents or licences and be approved again. Null = no limit.
    valid_until: model.dateTime().nullable(),
    // Admin freeze: services of this type stop selling until unfrozen.
    frozen: model.boolean().default(false),
    frozen_reason: model.text().nullable(),
    reviewed_by: model.text().nullable(),
    reviewed_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["seller_id", "service_type_id"], unique: true, where: "deleted_at IS NULL" },
    { on: ["status"] },
  ])

export default ProviderServiceType
