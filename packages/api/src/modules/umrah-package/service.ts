import { MedusaService } from "@medusajs/framework/utils"
import UmrahPackage from "./models/package"
import PackageBooking from "./models/package-booking"

class UmrahPackageModuleService extends MedusaService({ UmrahPackage, PackageBooking }) {}

export default UmrahPackageModuleService
