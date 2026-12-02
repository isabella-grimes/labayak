import { model } from "@medusajs/framework/utils"

/**
 * A Labayak department (Hotels, Flight ticketing, Visa…). The admin adds,
 * renames and hides departments. Teams (Mercur sellers) belong to one
 * department through their metadata.department_type (= handle), and each
 * service type belongs to one department: a team sells only its own
 * department's service types.
 */
const Department = model
  .define("department", {
    id: model.id({ prefix: "dept" }).primaryKey(),
    handle: model.text().unique(),
    name: model.text(),
    name_ar: model.text().nullable(),
    is_active: model.boolean().default(true),
    rank: model.number().default(0),
  })

export default Department
