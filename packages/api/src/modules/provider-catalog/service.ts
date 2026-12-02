import { MedusaService } from "@medusajs/framework/utils"
import ServiceType from "./models/service-type"
import ProviderServiceType from "./models/provider-service-type"
import ServiceListing from "./models/service-listing"
import ProviderDocument from "./models/provider-document"
import Department from "./models/department"

class ProviderCatalogModuleService extends MedusaService({
  ServiceType,
  ProviderServiceType,
  ServiceListing,
  ProviderDocument,
  Department,
}) {}

export default ProviderCatalogModuleService
