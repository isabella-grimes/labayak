import { MedusaService } from "@medusajs/framework/utils"
import DepartmentOrder from "./models/department-order"
import UmrahPackage from "./models/package"
import PackageBooking from "./models/package-booking"
import PackagePurchase from "./models/package-purchase"

class UmrahPackageModuleService extends MedusaService({ UmrahPackage, PackageBooking, PackagePurchase, DepartmentOrder }) {}

export default UmrahPackageModuleService
