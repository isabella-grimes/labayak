import { model } from "@medusajs/framework/utils"
import Wallet from "./wallet"

/**
 * Append-only ledger. Every balance change writes one row, so the balance can
 * always be reconciled against the sum of transactions.
 */
const WalletTransaction = model.define("wallet_transaction", {
  id: model.id({ prefix: "wtx" }).primaryKey(),
  type: model.enum(["credit", "debit"]),
  reason: model.enum([
    "topup",
    "order_payment",
    "hotel_booking",
    "refund",
    "adjustment",
    "reversal",
    "package_purchase",
    "sales_profit",
  ]),
  amount: model.bigNumber(),
  balance_after: model.bigNumber(),
  // cart id, order id, top-up request id, payment id…
  reference: model.text().nullable(),
  note: model.text().nullable(),
  // admin user id for manual actions, "system" for automatic ones
  created_by: model.text().nullable(),
  wallet: model.belongsTo(() => Wallet, { mappedBy: "transactions" }),
})

export default WalletTransaction
