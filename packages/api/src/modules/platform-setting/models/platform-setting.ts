import { model } from "@medusajs/framework/utils"

/** Platform-wide settings the admin edits in the panel (one JSON value per key). */
const PlatformSetting = model
  .define("platform_setting", {
    id: model.id({ prefix: "pset" }).primaryKey(),
    key: model.text(),
    value: model.json(),
    updated_by: model.text().nullable(),
  })
  .indexes([{ on: ["key"], unique: true, where: "deleted_at IS NULL" }])

export default PlatformSetting
