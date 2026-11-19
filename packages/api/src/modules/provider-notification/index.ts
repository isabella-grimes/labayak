import { Module } from "@medusajs/framework/utils"
import ProviderNotificationModuleService from "./service"

export const PROVIDER_NOTIFICATION_MODULE = "provider_notification"

export default Module(PROVIDER_NOTIFICATION_MODULE, {
  service: ProviderNotificationModuleService,
})

export { ProviderNotificationModuleService }
