import { MedusaContainer } from "@medusajs/framework/types"
import { MathBN, MedusaError, Modules } from "@medusajs/framework/utils"
import { WALLET_MODULE, WalletModuleService } from "../../../modules/wallet"

export type WalletTransactionInput = {
  customer_id: string
  type: "credit" | "debit"
  reason:
    | "topup"
    | "order_payment"
    | "hotel_booking"
    | "refund"
    | "adjustment"
    | "reversal"
    | "package_purchase"
    | "sales_profit"
  amount: number | string
  currency_code?: string
  reference?: string | null
  note?: string | null
  created_by?: string | null
}

export type WalletTransactionResult = {
  wallet_id: string
  transaction_id: string
  balance: number
}

/**
 * The single place where a wallet balance changes.
 *
 * Runs under a per-agency lock so two checkouts (or a checkout and an admin
 * approval) can never read the same balance and both write. A debit that would
 * take the balance below zero is refused.
 */
export async function applyWalletTransaction(
  container: MedusaContainer,
  input: WalletTransactionInput
): Promise<WalletTransactionResult> {
  const walletService: WalletModuleService = container.resolve(WALLET_MODULE)
  const locking = container.resolve(Modules.LOCKING)

  const amount = MathBN.convert(input.amount)
  if (amount.lte(0)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Wallet amount must be greater than zero"
    )
  }

  return await locking.execute(`wallet:${input.customer_id}`, async () => {
    let [wallet] = await walletService.listWallets({
      customer_id: input.customer_id,
    })

    if (!wallet) {
      wallet = await walletService.createWallets({
        customer_id: input.customer_id,
        balance: 0,
        currency_code: input.currency_code ?? "sar",
      })
    }

    if (
      input.currency_code &&
      wallet.currency_code.toLowerCase() !== input.currency_code.toLowerCase()
    ) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Wallet is in ${wallet.currency_code.toUpperCase()}, cannot apply ${input.currency_code.toUpperCase()}`
      )
    }

    const current = MathBN.convert(wallet.balance)
    const next =
      input.type === "credit"
        ? MathBN.add(current, amount)
        : MathBN.sub(current, amount)

    if (input.type === "debit" && next.lt(0)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Insufficient wallet balance. Available: ${current.toFixed(2)} ${wallet.currency_code.toUpperCase()}, required: ${amount.toFixed(2)}`
      )
    }

    await walletService.updateWallets({ id: wallet.id, balance: next.toNumber() })

    const transaction = await walletService.createWalletTransactions({
      wallet_id: wallet.id,
      type: input.type,
      reason: input.reason,
      amount: amount.toNumber(),
      balance_after: next.toNumber(),
      reference: input.reference ?? null,
      note: input.note ?? null,
      created_by: input.created_by ?? "system",
    })

    return {
      wallet_id: wallet.id,
      transaction_id: transaction.id,
      balance: next.toNumber(),
    }
  })
}
