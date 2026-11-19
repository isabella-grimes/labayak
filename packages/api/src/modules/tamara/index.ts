import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import TamaraPaymentProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [TamaraPaymentProviderService],
})
