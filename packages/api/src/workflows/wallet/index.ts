import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { applyWalletTransactionStep } from "./steps/apply-wallet-transaction"
import {
  getPendingTopupStep,
  markTopupReviewedStep,
} from "./steps/review-topup-request"

/** Admin confirms the bank transfer arrived: credit the wallet, close the request. */
export const approveTopupWorkflow = createWorkflow(
  "approve-wallet-topup",
  (input: { id: string; reviewed_by: string; admin_note?: string | null }) => {
    const request = getPendingTopupStep({ id: input.id })

    const txInput = transform({ request, input }, ({ request, input }) => ({
      customer_id: request.customer_id,
      type: "credit" as const,
      reason: "topup" as const,
      amount: request.amount as unknown as number,
      currency_code: request.currency_code,
      reference: request.id,
      note: `Bank transfer ${request.transfer_reference} (${request.bank_name})`,
      created_by: input.reviewed_by,
    }))

    const tx = applyWalletTransactionStep(txInput)

    const reviewInput = transform({ input, tx }, ({ input, tx }) => ({
      id: input.id,
      status: "approved" as const,
      reviewed_by: input.reviewed_by,
      admin_note: input.admin_note ?? null,
      transaction_id: tx.transaction_id,
    }))

    const updated = markTopupReviewedStep(reviewInput)

    return new WorkflowResponse({ request: updated, balance: tx.balance })
  }
)

export const rejectTopupWorkflow = createWorkflow(
  "reject-wallet-topup",
  (input: { id: string; reviewed_by: string; admin_note?: string | null }) => {
    getPendingTopupStep({ id: input.id })

    const reviewInput = transform({ input }, ({ input }) => ({
      id: input.id,
      status: "rejected" as const,
      reviewed_by: input.reviewed_by,
      admin_note: input.admin_note ?? null,
    }))

    const updated = markTopupReviewedStep(reviewInput)
    return new WorkflowResponse(updated)
  }
)

/** Manual credit/debit by an admin, e.g. a correction or goodwill credit. */
export const adjustWalletWorkflow = createWorkflow(
  "adjust-wallet",
  (input: {
    customer_id: string
    type: "credit" | "debit"
    amount: number
    note: string
    created_by: string
  }) => {
    const txInput = transform({ input }, ({ input }) => ({
      customer_id: input.customer_id,
      type: input.type,
      reason: "adjustment" as const,
      amount: input.amount,
      note: input.note,
      created_by: input.created_by,
    }))
    const tx = applyWalletTransactionStep(txInput)
    return new WorkflowResponse(tx)
  }
)
