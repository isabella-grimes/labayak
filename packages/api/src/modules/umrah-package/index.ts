import { Module } from "@medusajs/framework/utils"
import UmrahPackageModuleService from "./service"

export const UMRAH_PACKAGE_MODULE = "umrah_package"

export default Module(UMRAH_PACKAGE_MODULE, {
  service: UmrahPackageModuleService,
})

export { UmrahPackageModuleService }
