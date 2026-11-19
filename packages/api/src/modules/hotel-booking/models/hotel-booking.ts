import { model } from "@medusajs/framework/utils"

/**
 * A hotel reservation made through an external supplier (LiteAPI for now).
 *
 * Lifecycle: quoted (prebook done, price locked server-side) → confirmed
 * (wallet debited, supplier booked) → cancelled. A quote that fails to book
 * becomes "failed" and the wallet debit is reversed.
 *
 * Prices: net_amount is what Labayak pays the supplier; sell_amount is what
 * the agency pays (net + markup). The agency never sends prices to us.
 */
const HotelBooking = model
  .define("hotel_booking", {
    id: model.id({ prefix: "hbk" }).primaryKey(),
    customer_id: model.text(),
    supplier: model.text().default("liteapi"),
    status: model
      .enum(["quoted", "confirmed", "failed", "cancelled"])
      .default("quoted"),

    hotel_id: model.text(),
    hotel_name: model.text(),
    city: model.text().nullable(),
    hotel_address: model.text().nullable(),
    hotel_photo: model.text().nullable(),
    checkin: model.text(),
    checkout: model.text(),
    // [{ name, board, adults, children }]
    rooms: model.json(),
    // [{ occupancyNumber, firstName, lastName, email }]
    guests: model.json().nullable(),
    holder: model.json().nullable(),

    currency_code: model.text().default("sar"),
    net_amount: model.bigNumber(),
    sell_amount: model.bigNumber(),
    markup_percent: model.number(),
    refundable: model.boolean().default(false),
    cancellation_policies: model.json().nullable(),

    prebook_id: model.text().nullable(),
    quote_expires_at: model.dateTime().nullable(),
    supplier_booking_id: model.text().nullable(),
    hotel_confirmation_code: model.text().nullable(),
    sandbox: model.boolean().default(true),
    // Which site booked it: "b2b" (agents) or "b2c" (customers).
    channel: model.text().default("b2b"),

    wallet_transaction_id: model.text().nullable(),
    refund_amount: model.bigNumber().nullable(),
    cancellation_fee: model.bigNumber().nullable(),
    cancelled_at: model.dateTime().nullable(),
    failure_reason: model.text().nullable(),
  })
  .indexes([{ on: ["customer_id"] }, { on: ["status"] }])

export default HotelBooking
