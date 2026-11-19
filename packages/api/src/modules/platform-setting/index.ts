import { Module } from "@medusajs/framework/utils"
import PlatformSettingModuleService from "./service"

export const PLATFORM_SETTING_MODULE = "platform_setting"

export default Module(PLATFORM_SETTING_MODULE, {
  service: PlatformSettingModuleService,
})

export { PlatformSettingModuleService }
