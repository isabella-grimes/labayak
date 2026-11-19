import { MedusaService } from "@medusajs/framework/utils"
import ServiceType from "./models/service-type"
import ProviderServiceType from "./models/provider-service-type"
import ServiceListing from "./models/service-listing"
import ProviderDocument from "./models/provider-document"

class ProviderCatalogModuleService extends MedusaService({
  ServiceType,
  ProviderServiceType,
  ServiceListing,
  ProviderDocument,
}) {}

export default ProviderCatalogModuleService
