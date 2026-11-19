import { MedusaService } from "@medusajs/framework/utils"
import Wallet from "./models/wallet"
import WalletTransaction from "./models/wallet-transaction"
import TopupRequest from "./models/topup-request"

class WalletModuleService extends MedusaService({
  Wallet,
  WalletTransaction,
  TopupRequest,
}) {}

export default WalletModuleService
