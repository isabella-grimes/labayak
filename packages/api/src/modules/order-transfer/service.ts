import { MedusaService } from "@medusajs/framework/utils"
import OrderTransfer from "./models/order-transfer"

class OrderTransferModuleService extends MedusaService({ OrderTransfer }) {}

export default OrderTransferModuleService
