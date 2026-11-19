import { model } from "@medusajs/framework/utils"

/**
 * Work for one department (a seller in Mercur terms): the items of a paid
 * purchase or customer booking that the admin assigned to it. The
 * department starts it and marks it completed; when every department order
 * of a purchase or booking is completed, so is the purchase or booking.
 */
const DepartmentOrder = model
  .define("department_order", {
    id: model.id({ prefix: "dord" }).primaryKey(),
    seller_id: model.text(),
    source_type: model.enum(["purchase", "booking"]),
    source_id: model.text(),
    package_id: model.text(),
    package_title: model.text().nullable(),
    agency_customer_id: model.text().nullable(),
    agency_name: model.text().nullable(),
    items: model.json(),
    travellers: model.number(),
    departure_date: model.dateTime().nullable(),
    return_date: model.dateTime().nullable(),
    // Who to contact: the customer (booking) or the agency (purchase).
    contact: model.json().nullable(),
    status: model.enum(["assigned", "in_progress", "completed", "cancelled"]).default("assigned"),
    admin_note: model.text().nullable(),
    department_note: model.text().nullable(),
    assigned_by: model.text().nullable(),
    started_at: model.dateTime().nullable(),
    completed_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["seller_id", "status"] }, { on: ["source_type", "source_id"] }])

export default DepartmentOrder
