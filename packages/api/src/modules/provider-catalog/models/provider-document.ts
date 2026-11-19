import { model } from "@medusajs/framework/utils"

/**
 * A document or licence a provider sends to Labayak: at any time, or to
 * renew a service type whose approval has run out. An admin accepts or
 * rejects it; accepting does not by itself extend an approval (the admin
 * sets the new "valid until" date on the service type).
 */
const ProviderDocument = model
  .define("provider_document", {
    id: model.id({ prefix: "pdoc" }).primaryKey(),
    seller_id: model.text(),
    // The service type this document is for, if any.
    service_type_id: model.text().nullable(),
    title: model.text(),
    licence_number: model.text().nullable(),
    // Expiry date printed on the document, as stated by the provider.
    expires_on: model.dateTime().nullable(),
    // Older documents: a public link. New documents: a private file (file_key)
    // only the admin and the provider can download, signed in.
    file_url: model.text().nullable(),
    file_key: model.text().nullable(),
    file_name: model.text().nullable(),
    note: model.text().nullable(),
    status: model.enum(["submitted", "accepted", "rejected"]).default("submitted"),
    admin_note: model.text().nullable(),
    reviewed_by: model.text().nullable(),
    reviewed_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["seller_id"] }, { on: ["status"] }])

export default ProviderDocument
