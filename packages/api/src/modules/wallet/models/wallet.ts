import { model } from "@medusajs/framework/utils"
import WalletTransaction from "./wallet-transaction"

/**
 * One prepaid balance per agency (Medusa customer).
 * Agencies top up by bank transfer; an admin approves the transfer and the
 * balance is credited. Orders paid "by wallet" are debited from it.
 */
const Wallet = model
  .define("wallet", {
    id: model.id({ prefix: "wal" }).primaryKey(),
    customer_id: model.text().unique(),
    balance: model.bigNumber().default(0),
    currency_code: model.text().default("sar"),
    transactions: model.hasMany(() => WalletTransaction, {
      mappedBy: "wallet",
    }),
  })
  .cascades({ delete: ["transactions"] })

export default Wallet
