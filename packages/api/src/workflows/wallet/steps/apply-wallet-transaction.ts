import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  applyWalletTransaction,
  WalletTransactionInput,
} from "../utils/apply-transaction"

/**
 * Applies a credit or debit. If a later step in the workflow fails, the
 * compensation writes the opposite "reversal" entry, so the ledger stays
 * complete instead of rows being deleted.
 */
export const applyWalletTransactionStep = createStep(
  "apply-wallet-transaction",
  async (input: WalletTransactionInput, { container }) => {
    const result = await applyWalletTransaction(container, input)
    return new StepResponse(result, input)
  },
  async (input, { container }) => {
    if (!input) {
      return
    }
    await applyWalletTransaction(container, {
      customer_id: input.customer_id,
      type: input.type === "credit" ? "debit" : "credit",
      reason: "reversal",
      amount: input.amount,
      reference: input.reference,
      note: "Automatic reversal after a failed operation",
      created_by: "system",
    })
  }
)
