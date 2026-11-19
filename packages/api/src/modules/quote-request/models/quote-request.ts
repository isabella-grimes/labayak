import { model } from "@medusajs/framework/utils"

/**
 * "Request a quotation": a buyer describes the trip and the services needed;
 * Labayak's team replies with a price. Comes from either site (channel).
 */
const QuoteRequest = model
  .define("quote_request", {
    id: model.id({ prefix: "qr" }).primaryKey(),
    channel: model.text().default("b2c"),
    customer_id: model.text().nullable(),
    name: model.text(),
    email: model.text(),
    phone: model.text().nullable(),
    company_name: model.text().nullable(),
    // Umrah or Hajj.
    trip_type: model.enum(["umrah", "hajj"]).default("umrah"),
    // Service type handles the buyer ticked, e.g. ["visa", "hotel"].
    services: model.json(),
    // A specific marketplace listing the request started from, if any.
    listing_id: model.text().nullable(),
    travellers: model.number().default(1),
    arrival_date: model.dateTime().nullable(),
    departure_date: model.dateTime().nullable(),
    nationality: model.text().nullable(),
    notes: model.text().nullable(),
    status: model.enum(["new", "in_progress", "quoted", "closed"]).default("new"),
    quoted_amount: model.bigNumber().nullable(),
    currency_code: model.text().default("sar"),
    // Shown to the buyer with the quote.
    reply: model.text().nullable(),
    handled_by: model.text().nullable(),
    handled_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["status"] }, { on: ["customer_id"] }])

export default QuoteRequest
