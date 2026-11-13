import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import TabbyPaymentProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [TabbyPaymentProviderService],
})
